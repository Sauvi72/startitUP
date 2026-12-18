import express from "express";
import { DatabaseSync } from "node:sqlite";
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { summarize } from "./insights.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const uid = () => randomUUID();
const hash = (value) => createHash("sha256").update(value).digest("hex");
const fail = (status, message) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};
const passwordHash = (value) => {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(value, salt, 64).toString("hex")}`;
};
const verifyPassword = (value, stored) => {
  const [salt, key] = stored.split(":");
  return timingSafeEqual(Buffer.from(key, "hex"), scryptSync(value, salt, 64));
};
const cleanText = (value, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
export function validateDemo(input) {
  if (!input || typeof input !== "object") fail(400, "Invalid demo data.");
  const title = cleanText(input.title, 100);
  if (!title) fail(400, "Give your demo a title.");
  if (!Array.isArray(input.steps) || input.steps.length > 30)
    fail(400, "A demo can contain up to 30 steps.");
  const ids = new Set();
  const steps = input.steps.map((s, i) => {
    if (!s || typeof s !== "object") fail(400, "Invalid step data.");
    if (
      typeof s.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,80}$/.test(s.id) ||
      ids.has(s.id)
    )
      fail(400, "Step identifiers must be unique.");
    ids.add(s.id);
    const image = typeof s.image === "string" ? s.image : "";
    if (
      !/^\/samples\/[a-z-]+\.svg$/.test(image) &&
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
    )
      fail(400, "Use a PNG, JPG, or WebP screenshot.");
    if (image.length > 4_000_000)
      fail(400, "Each screenshot must be smaller than 3 MB.");
    const x = Number(s.x),
      y = Number(s.y),
      size = Number(s.size ?? 10);
    if (
      ![x, y, size].every(Number.isFinite) ||
      x < 2 ||
      x > 98 ||
      y < 2 ||
      y > 98 ||
      size < 4 ||
      size > 35
    )
      fail(400, "Hotspot position or size is invalid.");
    return {
      id: s.id,
      title: cleanText(s.title, 100) || `Step ${i + 1}`,
      body: cleanText(s.body, 600),
      cta: cleanText(s.cta, 50) || "Continue",
      image,
      x,
      y,
      size,
      targetId: cleanText(s.targetId, 80),
    };
  });
  for (const s of steps)
    if (s.targetId && (!ids.has(s.targetId) || s.targetId === s.id))
      fail(400, "Choose a different, existing destination step.");
  // A published path must reach the end; cycles trap viewers and corrupt completion metrics.
  for (const start of steps) {
    const seen = new Set();
    let step = start;
    while (step) {
      if (seen.has(step.id))
        fail(400, "Branch destinations cannot create a loop.");
      seen.add(step.id);
      const index = steps.indexOf(step);
      step = step.targetId
        ? steps.find((s) => s.id === step.targetId)
        : steps[index + 1];
    }
  }
  return {
    title,
    description: cleanText(input.description, 300),
    category: ["Product tour", "Onboarding", "Feature launch"].includes(
      input.category,
    )
      ? input.category
      : "Product tour",
    steps,
  };
}
function starter() {
  return {
    title: "Meet your new workspace",
    description: "A little less busywork. A lot more momentum.",
    category: "Product tour",
    steps: [
      {
        id: uid(),
        title: "Your projects, all together",
        body: "Welcome to Orbit. Get a clear picture of every project, without switching between tabs.",
        cta: "Show me around",
        image: "/samples/projects.svg",
        x: 19,
        y: 31,
        size: 9,
        targetId: "",
      },
      {
        id: uid(),
        title: "Keep the good ideas moving",
        body: "Move a task from idea to in progress. Every teammate stays in the loop.",
        cta: "See the insights",
        image: "/samples/board.svg",
        x: 53,
        y: 44,
        size: 10,
        targetId: "",
      },
      {
        id: uid(),
        title: "A clearer view of progress",
        body: "Spot what is working and celebrate the wins. Your team’s next chapter starts here.",
        cta: "Finish tour",
        image: "/samples/insights.svg",
        x: 67,
        y: 57,
        size: 11,
        targetId: "",
      },
    ],
  };
}
function normalizeBase(value = "") {
  const trimmed = String(value).trim().replace(/^\/+|\/+$/g, "");
  return trimmed ? `/${trimmed}` : "";
}
export function createApp({
  dbPath = process.env.DB_PATH || resolve(root, "data/startitup.sqlite"),
  basePath = process.env.BASE_PATH || "",
} = {}) {
  const base = normalizeBase(basePath);
  const mount = base || "/";
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,password TEXT,guest INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS auth(token TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires INTEGER);
    CREATE TABLE IF NOT EXISTS demos(id TEXT PRIMARY KEY,owner TEXT REFERENCES users(id),draft TEXT,published TEXT,slug TEXT UNIQUE,version INTEGER DEFAULT 0,updated_at INTEGER,created_at INTEGER);
    CREATE TABLE IF NOT EXISTS visits(id TEXT PRIMARY KEY,demo_id TEXT REFERENCES demos(id) ON DELETE CASCADE,version INTEGER,steps TEXT,current_step TEXT,history TEXT,completed INTEGER DEFAULT 0,created_at INTEGER,updated_at INTEGER);
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,session_id TEXT REFERENCES visits(id) ON DELETE CASCADE,step_id TEXT,type TEXT,duration INTEGER DEFAULT 0,created_at INTEGER);
    CREATE INDEX IF NOT EXISTS visits_demo ON visits(demo_id,version);
    CREATE INDEX IF NOT EXISTS events_visit ON events(session_id);
  `);
  const app = express();
  const router = express.Router();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  router.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method !== "GET" && req.get("origin")) {
      try {
        const originHost = new URL(req.get("origin")).host;
        const forwardedHost = (req.get("x-forwarded-host") || "")
          .split(",")[0]
          .trim();
        const extraHosts = (process.env.ALLOWED_ORIGINS || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const allowed = new Set(
          [req.get("host"), forwardedHost, ...extraHosts].filter(Boolean),
        );
        if (!allowed.has(originHost))
          return res
            .status(403)
            .json({ error: "Cross-origin requests are not allowed." });
      } catch {
        return res.status(403).json({ error: "Invalid origin." });
      }
    }
    next();
  });
  router.use(express.json({ limit: "32mb" }));
  router.get(["/api/download/:kind", "/downloads/:file"], (req, res, next) => {
    const names = {
      source: "startitup-source.zip",
      extension: "startitup-extension.zip",
    };
    const requested = req.params.kind
      ? names[req.params.kind]
      : req.params.file;
    if (!Object.values(names).includes(requested))
      return res.status(404).json({ error: "Download not found." });
    const path = resolve(root, "public/downloads", requested);
    if (!existsSync(path))
      return res
        .status(503)
        .json({
          error:
            "Download is not ready. Run npm run build to package the project.",
        });
    res.set("Cache-Control", "no-store");
    res.download(path, requested, (error) => {
      if (error) next(error);
    });
  });
  router.use((req, res, next) => {
    const token = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("startitup_session="))
      ?.slice(18);
    if (token)
      req.user = db
        .prepare(
          "SELECT u.* FROM users u JOIN auth a ON a.user_id=u.id WHERE a.token=? AND a.expires>?",
        )
        .get(hash(token), Date.now());
    next();
  });
  const requireUser = (req, res, next) =>
    req.user
      ? next()
      : res.status(401).json({ error: "Please sign in to continue." });
  const safeUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    guest: !!u.guest,
  });
  function session(req, res, user) {
    const token = randomBytes(32).toString("hex");
    db.prepare("INSERT INTO auth VALUES(?,?,?)").run(
      hash(token),
      user.id,
      Date.now() + 7 * 86400_000,
    );
    res.cookie("startitup_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.secure,
      maxAge: 7 * 86400_000,
      path: mount,
    });
  }
  function insertDemo(owner, draft) {
    const id = uid(),
      now = Date.now();
    db.prepare(
      "INSERT INTO demos(id,owner,draft,slug,updated_at,created_at) VALUES(?,?,?,?,?,?)",
    ).run(
      id,
      owner,
      JSON.stringify(draft),
      randomBytes(9).toString("hex"),
      now,
      now,
    );
    return id;
  }
  function owned(req) {
    const d = db
      .prepare("SELECT * FROM demos WHERE id=? AND owner=?")
      .get(req.params.id, req.user.id);
    if (!d) fail(404, "Demo not found.");
    return d;
  }
  const attempts = new Map();
  const limit = (req, res, next) => {
    const key = req.ip,
      now = Date.now();
    let a = attempts.get(key);
    if (!a || now - a.start > 60_000) a = { start: now, count: 0 };
    a.count++;
    attempts.set(key, a);
    if (attempts.size > 10000) attempts.clear();
    if (a.count > 25)
      return res
        .status(429)
        .json({ error: "Too many attempts. Please try again in a minute." });
    next();
  };
  router.get("/api/health", (_, res) => res.json({ ok: true, app: "StartitUP" }));
  router.get("/api/me", (req, res) =>
    res.json({ user: req.user ? safeUser(req.user) : null }),
  );
  router.post("/api/auth/guest", limit, (req, res) => {
    if (req.user) return res.json({ user: safeUser(req.user) });
    const u = {
      id: uid(),
      name: "Your workspace",
      email: null,
      password: null,
      guest: 1,
    };
    db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run(
      u.id,
      u.name,
      u.email,
      u.password,
      1,
    );
    insertDemo(u.id, starter());
    session(req, res, u);
    res.json({ user: safeUser(u) });
  });
  router.post("/api/auth/register", limit, (req, res) => {
    const name = cleanText(req.body.name, 80),
      email = cleanText(req.body.email, 254).toLowerCase(),
      password = req.body.password;
    if (
      !name ||
      !/^\S+@\S+\.\S+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 200
    )
      fail(
        400,
        "Use your name, a valid email, and a password of 10–200 characters.",
      );
    if (db.prepare("SELECT id FROM users WHERE email=?").get(email))
      fail(409, "An account with that email already exists.");
    let id = req.user?.guest ? req.user.id : uid();
    if (req.user?.guest)
      db.prepare(
        "UPDATE users SET name=?,email=?,password=?,guest=0 WHERE id=?",
      ).run(name, email, passwordHash(password), id);
    else {
      db.prepare("INSERT INTO users VALUES(?,?,?,?,0)").run(
        id,
        name,
        email,
        passwordHash(password),
      );
      insertDemo(id, starter());
    }
    const u = db.prepare("SELECT * FROM users WHERE id=?").get(id);
    session(req, res, u);
    res.status(201).json({ user: safeUser(u) });
  });
  router.post("/api/auth/login", limit, (req, res) => {
    const email = cleanText(req.body.email, 254).toLowerCase();
    const u = db.prepare("SELECT * FROM users WHERE email=?").get(email);
    if (
      typeof req.body.password !== "string" ||
      req.body.password.length > 200 ||
      !u?.password ||
      !verifyPassword(req.body.password, u.password)
    )
      fail(401, "Email or password is incorrect.");
    session(req, res, u);
    res.json({ user: safeUser(u) });
  });
  router.post("/api/auth/logout", (req, res) => {
    const token = req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith("startitup_session="))
      ?.slice(18);
    if (token) db.prepare("DELETE FROM auth WHERE token=?").run(hash(token));
    res.clearCookie("startitup_session", { path: mount });
    res.json({ ok: true });
  });
  router.get("/api/demos", requireUser, (req, res) => {
    const demos = db
      .prepare("SELECT * FROM demos WHERE owner=? ORDER BY updated_at DESC")
      .all(req.user.id)
      .map((d) => ({
        ...JSON.parse(d.draft),
        id: d.id,
        slug: d.slug,
        published: !!d.published,
        version: d.version,
        updatedAt: d.updated_at,
        views: db
          .prepare("SELECT COUNT(*) AS n FROM visits WHERE demo_id=?")
          .get(d.id).n,
        completed: db
          .prepare(
            "SELECT COUNT(*) AS n FROM visits WHERE demo_id=? AND completed=1",
          )
          .get(d.id).n,
      }));
    res.json({ demos });
  });
  router.post("/api/demos", requireUser, (req, res) => {
    const draft = validateDemo({
      title: req.body.title || "Untitled demo",
      description: req.body.description || "",
      category: req.body.category,
      steps: [],
    });
    const id = insertDemo(req.user.id, draft);
    res.status(201).json({ id });
  });
  router.get("/api/demos/:id", requireUser, (req, res) => {
    const d = owned(req);
    res.json({
      ...JSON.parse(d.draft),
      id: d.id,
      slug: d.slug,
      published: !!d.published,
      version: d.version,
      updatedAt: d.updated_at,
    });
  });
  router.put("/api/demos/:id", requireUser, (req, res) => {
    const d = owned(req),
      draft = validateDemo(req.body);
    if (req.body.updatedAt !== d.updated_at)
      fail(
        409,
        "This demo changed in another tab. Reload before saving to avoid overwriting it.",
      );
    const now = Math.max(Date.now(), d.updated_at + 1);
    db.prepare("UPDATE demos SET draft=?,updated_at=? WHERE id=?").run(
      JSON.stringify(draft),
      now,
      d.id,
    );
    res.json({ updatedAt: now });
  });
  router.post("/api/demos/:id/publish", requireUser, (req, res) => {
    const d = owned(req),
      draft = validateDemo(JSON.parse(d.draft));
    if (!draft.steps.length)
      fail(400, "Add at least one screenshot before publishing.");
    db.prepare("UPDATE demos SET published=?,version=version+1 WHERE id=?").run(
      JSON.stringify(draft),
      d.id,
    );
    res.json({ slug: d.slug, version: d.version + 1 });
  });
  router.post("/api/demos/:id/unpublish", requireUser, (req, res) => {
    const d = owned(req);
    db.prepare("UPDATE demos SET published=NULL WHERE id=?").run(d.id);
    res.json({ ok: true });
  });
  router.post("/api/demos/:id/duplicate", requireUser, (req, res) => {
    const d = owned(req),
      draft = JSON.parse(d.draft);
    draft.title = cleanText(draft.title + " (copy)", 100);
    res.status(201).json({ id: insertDemo(req.user.id, draft) });
  });
  router.delete("/api/demos/:id", requireUser, (req, res) => {
    const d = owned(req);
    db.prepare("DELETE FROM demos WHERE id=?").run(d.id);
    res.json({ ok: true });
  });
  router.get("/api/demos/:id/analytics", requireUser, (req, res) => {
    const d = owned(req),
      published = d.published ? JSON.parse(d.published) : null;
    const sessions = db
      .prepare("SELECT * FROM visits WHERE demo_id=? AND version=?")
      .all(d.id, d.version);
    const events = db
      .prepare(
        "SELECT e.* FROM events e JOIN visits v ON v.id=e.session_id WHERE v.demo_id=? AND v.version=?",
      )
      .all(d.id, d.version);
    const summary = summarize(published?.steps || [], sessions, events);
    res.json({
      ...summary,
      title: JSON.parse(d.draft).title,
      published: !!published,
      version: d.version,
    });
  });
  router.get("/api/public/:slug", (req, res) => {
    const d = db
      .prepare("SELECT * FROM demos WHERE slug=? AND published IS NOT NULL")
      .get(req.params.slug);
    if (!d) fail(404, "This demo is not published or no longer exists.");
    res.json({ ...JSON.parse(d.published), id: d.id, version: d.version });
  });
  router.post("/api/public/:slug/visits", limit, (req, res) => {
    const d = db
      .prepare("SELECT * FROM demos WHERE slug=? AND published IS NOT NULL")
      .get(req.params.slug);
    if (!d) fail(404, "This demo is not available.");
    if (req.body.version !== d.version)
      fail(409, "This demo was updated. Reload to explore the latest version.");
    const draft = JSON.parse(d.published),
      id = randomBytes(24).toString("hex"),
      now = Date.now();
    db.prepare("INSERT INTO visits VALUES(?,?,?,?,?,?,0,?,?)").run(
      id,
      d.id,
      d.version,
      JSON.stringify(draft.steps),
      draft.steps[0].id,
      "[]",
      now,
      now,
    );
    db.prepare(
      "INSERT INTO events(session_id,step_id,type,created_at) VALUES(?,?,?,?)",
    ).run(id, draft.steps[0].id, "enter", now);
    res.status(201).json({ visitId: id });
  });
  router.post("/api/visits/:visitId/events", (req, res) => {
    const v = db
      .prepare(
        "SELECT v.* FROM visits v JOIN demos d ON d.id=v.demo_id WHERE v.id=? AND d.published IS NOT NULL",
      )
      .get(req.params.visitId);
    if (!v || Date.now() - v.created_at > 86400_000)
      fail(404, "Viewer session expired. Restart the tour.");
    if (v.completed) return res.json({ completed: true });
    const now = Date.now(),
      steps = JSON.parse(v.steps),
      index = steps.findIndex((s) => s.id === v.current_step),
      current = steps[index],
      history = JSON.parse(v.history),
      action = req.body.action;
    if (!["advance", "back", "miss"].includes(action))
      fail(400, "Unknown viewer action.");
    if (action === "miss") {
      const count = db
        .prepare(
          "SELECT COUNT(*) AS n FROM events WHERE session_id=? AND type='miss'",
        )
        .get(v.id).n;
      if (count >= 200) return res.json({ ok: true });
      db.prepare(
        "INSERT INTO events(session_id,step_id,type,created_at) VALUES(?,?,?,?)",
      ).run(v.id, current.id, "miss", now);
      return res.json({ ok: true });
    }
    if (action === "back" && !history.length)
      fail(400, "You are already at the first step.");
    const duration = Math.min(
      Math.max(0, Number(req.body.duration) || 0),
      now - v.updated_at,
      1800_000,
    );
    let next;
    if (action === "back") next = steps.find((s) => s.id === history.pop());
    else {
      next = current.targetId
        ? steps.find((s) => s.id === current.targetId)
        : steps[index + 1];
      history.push(current.id);
    }
    const type = next ? action : "complete";
    db.exec("BEGIN");
    try {
      db.prepare(
        "INSERT INTO events(session_id,step_id,type,duration,created_at) VALUES(?,?,?,?,?)",
      ).run(v.id, current.id, type, duration, now);
      db.prepare(
        "UPDATE visits SET current_step=?,history=?,completed=?,updated_at=? WHERE id=?",
      ).run(
        next?.id || current.id,
        JSON.stringify(history),
        next ? 0 : 1,
        now,
        v.id,
      );
      if (next)
        db.prepare(
          "INSERT INTO events(session_id,step_id,type,created_at) VALUES(?,?,?,?)",
        ).run(v.id, next.id, "enter", now);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    res.json({ stepId: next?.id, completed: !next });
  });
  router.use("/api", (req, res) =>
    res.status(404).json({ error: "API endpoint not found." }),
  );
  app.use(mount, router);
  app.use((err, req, res, next) => {
    if (err.status >= 400 && err.status < 500)
      return res.status(err.status).json({
        error:
          err.type === "entity.too.large"
            ? "This demo is too large. Use fewer or smaller screenshots."
            : err.message,
      });
    console.error(err);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });
  app.locals.db = db;
  return app;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const base = normalizeBase(process.env.BASE_PATH || "");
  const mount = base || "/";
  const app = createApp({ basePath: base });
  if (
    process.env.NODE_ENV === "production" ||
    process.argv.includes("--production")
  ) {
    if (!existsSync(resolve(root, "dist/index.html")))
      throw new Error("Run npm run build first.");
    app.use(
      mount,
      express.static(resolve(root, "dist"), { index: false, redirect: false }),
    );
    app.get(base ? [base, `${base}/{*path}`] : "/{*path}", (_, res) => {
      res.set("Cache-Control", "no-store");
      res.sendFile(resolve(root, "dist/index.html"));
    });
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({
      root,
      server: {
        middlewareMode: true,
        allowedHosts: process.env.CODEX_PREVIEW_HOST
          ? [process.env.CODEX_PREVIEW_HOST]
          : undefined,
      },
    });
    app.use(vite.middlewares);
  }
  app.listen(Number(process.env.PORT) || 3000, "0.0.0.0", (error) => {
    if (error) {
      console.error(error.message);
      process.exitCode = 1;
      return;
    }
    console.log("StartitUP is listening on port " + (process.env.PORT || 3000));
  });
}
