import test from "node:test";
import assert from "node:assert/strict";
import { createApp, validateDemo } from "../server/index.mjs";
import { summarize } from "../server/insights.mjs";

const step = (id, patch = {}) => ({
  id,
  title: "Step " + id,
  body: "An instruction",
  cta: "Next",
  image: "/samples/projects.svg",
  x: 30,
  y: 40,
  size: 10,
  targetId: "",
  ...patch,
});
const draft = (patch = {}) => ({
  title: "Test tour",
  description: "A real test",
  category: "Product tour",
  steps: [step("a"), step("b"), step("c")],
  ...patch,
});
test("validation rejects unsafe screenshots, duplicate ids, invalid coordinates, and cyclic branches", () => {
  for (const steps of [
    [step("a", { image: "javascript:alert(1)" })],
    [step("a"), step("a")],
    [step("a", { x: Infinity })],
    [step("a", { size: 100 })],
    [step("a", { targetId: "missing" })],
    [step("a"), step("b", { targetId: "a" })],
  ])
    assert.throws(() => validateDemo(draft({ steps })), { status: 400 });
  assert.equal(
    validateDemo(
      draft({ steps: [step("a", { targetId: "c" }), step("b"), step("c")] }),
    ).steps.length,
    3,
  );
});
test("insights separate active viewers from abandonment and require evidence", () => {
  const now = Date.now();
  const sessions = Array.from({ length: 4 }, (_, i) => ({
    id: String(i),
    current_step: "a",
    completed: i === 3 ? 1 : 0,
    updated_at: now - (i === 2 ? 100 : 31 * 60_000),
  }));
  const events = sessions.map((s) => ({
    session_id: s.id,
    step_id: "a",
    type: "enter",
  }));
  for (let i = 0; i < 3; i++)
    events.push({
      session_id: String(i),
      step_id: "a",
      type: "advance",
      duration: 25000,
    });
  for (let i = 0; i < 5; i++)
    events.push({ session_id: "0", step_id: "a", type: "miss" });
  const data = summarize([step("a")], sessions, events, now);
  assert.equal(data.views, 4);
  assert.equal(data.completionRate, 25);
  assert.equal(data.pending, 1);
  assert.equal(data.steps[0].abandoned, 2);
  assert.equal(data.steps[0].dropoff, 50);
  assert.equal(data.steps[0].dwell, 25);
  assert.equal(data.insightCount, 3);
  assert.equal(
    summarize([step("a")], sessions.slice(0, 1), events.slice(0, 1), now)
      .insightCount,
    0,
  );
});
test("end-to-end API: ownership, auth, drafts, publish snapshots, branches, analytics, versioning and deletion", async (t) => {
  const app = createApp({ dbPath: ":memory:" });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = "http://127.0.0.1:" + server.address().port;
  t.after(() => {
    server.close();
    app.locals.db.close();
  });
  let cookie = "";
  async function request(path, method = "GET", body, opts = {}) {
    const r = await fetch(base + "/api" + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...opts,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: r.status,
      data: await r.json(),
      cookie: r.headers.get("set-cookie"),
    };
  }
  await t.test("private endpoints reject unauthenticated requests", async () =>
    assert.equal((await request("/demos")).status, 401),
  );
  await t.test(
    "guest login creates private workspace and secure cookie attributes",
    async () => {
      const r = await request("/auth/guest", "POST");
      assert.equal(r.status, 200);
      assert.match(r.cookie, /HttpOnly/);
      assert.match(r.cookie, /SameSite=Lax/);
      cookie = r.cookie.split(";")[0];
      assert.equal((await request("/me")).data.user.guest, true);
    },
  );
  const id = (await request("/demos", "POST", { title: "A tour" })).data.id;
  let d = (await request("/demos/" + id)).data;
  await t.test(
    "owner can save a branching draft; stale save gets conflict",
    async () => {
      const r = await request("/demos/" + id, "PUT", {
        ...d,
        ...draft({
          steps: [step("a", { targetId: "c" }), step("b"), step("c")],
        }),
      });
      assert.equal(r.status, 200);
      assert.equal(
        (await request("/demos/" + id, "PUT", { ...d, ...draft() })).status,
        409,
      );
      d = (await request("/demos/" + id)).data;
      assert.equal(d.steps[0].targetId, "c");
    },
  );
  await t.test(
    "unpublished demo is private and cross-origin writes fail",
    async () => {
      assert.equal((await request("/public/" + d.slug)).status, 404);
      assert.equal(
        (
          await request(
            "/demos/" + id + "/publish",
            "POST",
            {},
            { Origin: "https://evil.example" },
          )
        ).status,
        403,
      );
    },
  );
  await t.test(
    "publish creates a stable snapshot isolated from new draft edits",
    async () => {
      assert.equal(
        (await request("/demos/" + id + "/publish", "POST")).status,
        200,
      );
      await request("/demos/" + id, "PUT", {
        ...d,
        title: "Unpublished title",
      });
      assert.equal(
        (await request("/public/" + d.slug)).data.title,
        "Test tour",
      );
    },
  );
  let visitId;
  await t.test(
    "tour start creates one visit; branch skips b; back works",
    async () => {
      const r = await request("/public/" + d.slug + "/visits", "POST", {
        version: 1,
      });
      assert.equal(r.status, 201);
      visitId = r.data.visitId;
      assert.equal(
        (
          await request("/visits/" + visitId + "/events", "POST", {
            action: "back",
          })
        ).status,
        400,
      );
      const next = await request("/visits/" + visitId + "/events", "POST", {
        action: "advance",
        duration: 100,
      });
      assert.equal(next.data.stepId, "c");
      assert.equal(
        (
          await request("/visits/" + visitId + "/events", "POST", {
            action: "back",
            duration: 100,
          })
        ).data.stepId,
        "a",
      );
      await request("/visits/" + visitId + "/events", "POST", {
        action: "miss",
      });
      await request("/visits/" + visitId + "/events", "POST", {
        action: "advance",
      });
      assert.equal(
        (
          await request("/visits/" + visitId + "/events", "POST", {
            action: "advance",
          })
        ).data.completed,
        true,
      );
      assert.equal(
        (
          await request("/visits/" + visitId + "/events", "POST", {
            action: "advance",
          })
        ).data.completed,
        true,
      );
    },
  );
  await t.test(
    "analytics count unique step viewers and no extra completion on repeat",
    async () => {
      const a = (await request("/demos/" + id + "/analytics")).data;
      assert.equal(a.views, 1);
      assert.equal(a.completed, 1);
      assert.equal(a.completionRate, 100);
      assert.equal(a.steps[1].viewers, 0);
      assert.equal(a.steps[0].viewers, 1);
      assert.equal(a.steps[0].misses, 1);
    },
  );
  await t.test(
    "another workspace cannot read, update, delete, publish or analyze owner demos",
    async () => {
      const saved = cookie;
      cookie = "";
      const r = await request("/auth/guest", "POST");
      cookie = r.cookie.split(";")[0];
      for (const [method, path, body] of [
        ["GET", ""],
        ["PUT", "", d],
        ["DELETE", ""],
        ["POST", "/publish"],
        ["POST", "/duplicate"],
        ["GET", "/analytics"],
      ])
        assert.equal(
          (await request("/demos/" + id + path, method, body)).status,
          404,
        );
      cookie = saved;
    },
  );
  await t.test(
    "guest upgrades to account without losing demos and can sign in again",
    async () => {
      const r = await request("/auth/register", "POST", {
        name: "Alex",
        email: "alex@example.test",
        password: "correct-horse-0123",
      });
      assert.equal(r.status, 201);
      cookie = r.cookie.split(";")[0];
      assert.equal((await request("/me")).data.user.guest, false);
      assert.equal((await request("/demos/" + id)).status, 200);
      await request("/auth/logout", "POST");
      assert.equal((await request("/demos")).status, 401);
      cookie = "";
      assert.equal(
        (
          await request("/auth/login", "POST", {
            email: "alex@example.test",
            password: "wrong",
          })
        ).status,
        401,
      );
      const login = await request("/auth/login", "POST", {
        email: "alex@example.test",
        password: "correct-horse-0123",
      });
      assert.equal(login.status, 200);
      cookie = login.cookie.split(";")[0];
      assert.equal((await request("/demos/" + id)).status, 200);
    },
  );
  await t.test(
    "republishing resets current version metrics while all-version totals survive",
    async () => {
      await request("/demos/" + id + "/publish", "POST");
      assert.equal(
        (await request("/demos/" + id + "/analytics")).data.views,
        0,
      );
      const list = (await request("/demos")).data.demos;
      assert.equal(list.find((d) => d.id === id).views, 1);
      assert.equal(
        (await request("/public/" + d.slug)).data.title,
        "Unpublished title",
      );
    },
  );
  await t.test(
    "duplicate is private, unpublishing closes shared link, deletion cascades events",
    async () => {
      const copy = await request("/demos/" + id + "/duplicate", "POST");
      assert.equal(copy.status, 201);
      assert.equal(
        (await request("/demos/" + copy.data.id)).data.published,
        false,
      );
      await request("/demos/" + id + "/unpublish", "POST");
      assert.equal((await request("/public/" + d.slug)).status, 404);
      assert.equal(
        (
          await request("/visits/" + visitId + "/events", "POST", {
            action: "advance",
          })
        ).status,
        404,
      );
      await request("/demos/" + id, "DELETE");
      assert.equal((await request("/demos/" + id)).status, 404);
      assert.equal(
        app.locals.db
          .prepare("SELECT COUNT(*) AS n FROM visits WHERE demo_id=?")
          .get(id).n,
        0,
      );
    },
  );
});
