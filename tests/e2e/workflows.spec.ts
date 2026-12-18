import { test, expect } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { unzipSync } from "fflate";

test("source downloads are real ZIP attachments with complete project code", async ({
  page,
}) => {
  const response = await page.request.get("/api/download/source");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toMatch(
    /^attachment; filename="?startitup-source\.zip"?$/,
  );
  expect(response.headers()["content-type"]).toContain("application/zip");
  const files = Object.keys(unzipSync(await response.body()));
  for (const file of [
    "package.json",
    "src/main.tsx",
    "server/index.mjs",
    "extension/manifest.json",
    "README.md",
  ])
    expect(files).toContain("startitUP/" + file);
  expect(
    files.some((f) => f.includes("/data/") || f.includes("/node_modules/")),
  ).toBe(false);
  await page.goto("/");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download source code" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("startitup-source.zip");
  expect(await download.failure()).toBeNull();
});

test("improvement studio turns measured friction into a link to the correct editor step", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the workspace" }).click();
  const list = await (await page.request.get("/api/demos")).json();
  const demo = list.demos[0];
  await page.request.post(`/api/demos/${demo.id}/publish`);
  const db = new DatabaseSync("work/e2e.sqlite");
  try {
    for (let i = 0; i < 6; i++) {
      const visit = await (
        await page.request.post(`/api/public/${demo.slug}/visits`, {
          data: { version: 1 },
        })
      ).json();
      await page.request.post(`/api/visits/${visit.visitId}/events`, {
        data: { action: "miss" },
      });
      if (i < 3)
        await page.request.post(`/api/visits/${visit.visitId}/events`, {
          data: { action: "advance", duration: 25000 },
        });
      db.prepare("UPDATE visits SET updated_at=? WHERE id=?").run(
        Date.now() - 31 * 60_000,
        visit.visitId,
      );
      db.prepare(
        "UPDATE events SET duration=25000 WHERE session_id=? AND type='advance'",
      ).run(visit.visitId);
    }
  } finally {
    db.close();
  }
  await page.getByRole("button", { name: "Improvement studio" }).click();
  await expect(
    page
      .getByRole("heading", { name: "Help viewers take the next step" })
      .first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "This step may need a clearer explanation",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Make the interactive area easier to find",
    }),
  ).toBeVisible();
  await page.screenshot({
    path: "work/improvement-studio.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Adjust hotspot" }).click();
  await expect(page.getByRole("textbox", { name: "Step title" })).toHaveValue(
    "Your projects, all together",
  );
});

test("create, edit, publish, play, measure and unpublish a branching product demo", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Try the workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "My demos" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create demo", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Demo name" })
    .fill("Launch the good stuff");
  await page
    .getByRole("textbox", { name: "A short description" })
    .fill("A delightful, clickable product walkthrough.");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create demo", exact: true })
    .click();
  await expect(page).toHaveURL(/editor/);
  await page.getByRole("button", { name: "Start with sample screens" }).click();
  await page
    .getByRole("textbox", { name: "Step title" })
    .fill("Find your next big idea");
  await page
    .getByRole("textbox", { name: "The explanation" })
    .fill("Start with a project and make a little progress every day.");
  await page.getByRole("button", { name: "Interaction", exact: true }).click();
  await page
    .getByRole("combobox", { name: "After this step" })
    .selectOption({ label: "See the bigger picture" });
  await page.getByLabel("Hotspot size", { exact: true }).fill("17");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.locator(".preview-banner")).toContainText("Draft preview");
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Find your next big idea" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "See the bigger picture" }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to editor" }).click();
  await page.getByRole("button", { name: "Publish demo", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Demo published" }),
  ).toBeVisible();
  const sharedURL = await page
    .getByRole("textbox", { name: "Published demo link" })
    .inputValue();
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto(sharedURL);
  await publicPage.getByRole("button", { name: "Explore the demo" }).click();
  await publicPage
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(
    publicPage.getByRole("heading", { name: "See the bigger picture" }).first(),
  ).toBeVisible();
  await publicPage.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    publicPage
      .getByRole("heading", { name: "Find your next big idea" })
      .first(),
  ).toBeVisible();
  await publicPage
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await publicPage
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(
    publicPage.getByRole("heading", {
      name: "Demo complete",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Back to demos" }).click();
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  await expect(page.getByText("1 reached the finish")).toBeVisible();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect(page.locator("tbody tr").nth(1)).toContainText("0");
  await page.getByRole("button", { name: "Improvement studio" }).click();
  await expect(
    page.getByRole("heading", { name: "No friction signals yet." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open your demo" }).click();
  await page.getByRole("button", { name: "Publish changes" }).click();
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", { name: "This story isn’t available." }),
  ).toBeVisible();
  expect(errors).toEqual([]);
  await publicContext.close();
});

test("upload screenshots, import extension captures, persist after reload and search", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the workspace" }).click();
  await page.getByRole("button", { name: "Create demo", exact: true }).click();
  await page.getByRole("textbox", { name: "Demo name" }).fill("Capture test");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Create demo", exact: true })
    .click();
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a7x8AAAAASUVORK5CYII=";
  await page.locator("input[type=file][multiple]").setInputFiles({
    name: "screen.png",
    mimeType: "image/png",
    buffer: Buffer.from(image.split(",")[1], "base64"),
  });
  await expect(page.getByRole("textbox", { name: "Step title" })).toHaveValue(
    "screen",
  );
  const capture = {
    format: "startitup-capture-v1",
    steps: [{ image, title: "Imported screen", x: 25, y: 35 }],
  };
  await page
    .locator('input[type=file][accept="application/json,.json"]')
    .setInputFiles({
      name: "capture.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(capture)),
    });
  await expect(page.getByRole("textbox", { name: "Step title" })).toHaveValue(
    "Imported screen",
  );
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /02.*Imported screen/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to demos" }).click();
  await page
    .getByRole("textbox", { name: "Search demos" })
    .fill("Capture test");
  await expect(
    page.getByRole("heading", { name: "Capture test", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Meet your new workspace", exact: true }),
  ).toHaveCount(0);
});

test("mobile workspace, editor and public viewer fit a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Try the workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "My demos" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "work/mobile-dashboard.png", fullPage: true });
  await page
    .getByRole("button", { name: "Edit Meet your new workspace" })
    .click();
  await expect(page.getByRole("textbox", { name: "Step title" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Explore the demo" }).click();
  await expect(
    page.getByRole("button", { name: "Show me around", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "work/mobile-player.png", fullPage: true });
});
