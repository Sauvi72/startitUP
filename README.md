# StartitUP

**Your product. Its best story.** A working Storylane-inspired interactive product-demo builder, with original branding and a friction-analysis add-on. This is an independently implemented portfolio project, not a copy of Storylane's source code or assets.

## Run on your Desktop

Requires **Node.js 24 or later** and npm. No paid APIs, external database, or environment secrets are required.

1. Extract the source archive to a folder called `startitUP` on your Desktop.
2. Open a terminal in that folder.
3. Run:

```sh
npm ci
npm run build
npm start
```

Open `http://localhost:3000` in your browser. Choose **Try the workspace** for an editable three-screen sample, or create an account. Guest workspaces can be converted to permanent accounts without losing demos. The screenshots in the sample show the fictional Orbit app; their metrics are illustration content, not StartitUP engagement data.

For development, run `npm run dev` instead. To use a different port, set the `PORT` environment variable in your shell. A custom database location can be set with `DB_PATH`.

`npm run build` also packages the capture extension and a clean source archive. Download the source through the welcome page or workspace footer. The source archive excludes accounts, captured uploads, databases, dependencies, and test results. `npm run package` regenerates those downloads without rebuilding the frontend.

## What works

- Account creation, login, logout, and guest-to-account conversion. Passwords use salted scrypt hashes; session tokens are hashed in SQLite and sent in HTTP-only, SameSite cookies.
- Private workspace with search, filtering, sorting, duplicate, and confirmed deletion.
- Screenshot uploads (PNG, JPEG, WebP), screenshot replacement, and Chrome-extension capture import.
- Visual hotspot positioning, hotspot sizing, editable instructions and buttons, step ordering, and deletion.
- Branching to another step; validation prevents loops and invalid destinations.
- Manual saving with an unsaved-changes indicator, unload protection, and optimistic concurrency checks across tabs.
- Draft previews that do not create analytics traffic.
- Publishing immutable snapshots, copyable links and iframe embed code, republishing, and unpublishing.
- Anonymous demo player with branching, back navigation, completion, and replay.
- Real session analytics: unique per-step viewers, measured departure time, missed clicks, completion, active sessions, and abandonment.
- Improvement studio with evidence-based explanations and links directly to the affected editor step.
- Responsive layouts, keyboard-accessible controls, focus-contained dialogs, and reduced-motion support.

## The original add-on: Improvement studio

This feature uses transparent rules rather than an external language model:

| Signal | Evidence required | Suggested improvement |
| --- | --- | --- |
| Drop-off | At least 3 step viewers; at least 30% abandoned on this step | Shorten the explanation and clarify the action |
| Long pause | At least 3 viewers and 3 measured departures; average time at least 20 seconds | Simplify the heading or split the instruction |
| Missed clicks | At least 3 viewers; at least 1 click outside the hotspot per viewer on average | Move or resize the hotspot |

An unfinished session becomes abandoned after **30 minutes without a step transition**. Active sessions are shown separately. Viewer counts represent tour sessions, not distinct human identities; replays count as new sessions. Repeated entry to the same step counts once per session, while backtracking contributes to average time. Time measurements are bounded by elapsed server time and capped at 30 minutes per transition. No final-page dwell is inferred for abandoned sessions. Because branches can skip screens, per-step viewers are not assumed to decrease monotonically.

Suggestions indicate possible friction, not proven causes. The user decides how to edit the tour. Analytics describe the **current published version**; dashboard totals include historical versions. Old-version events cannot contaminate new-version insights.

## Chrome capture extension

The source lives in `extension/`. A ready-to-extract ZIP is also available in `public/downloads/` and through the app's Quick guide.

1. In Chrome, open `chrome://extensions`.
2. Enable **Developer mode** and choose **Load unpacked**.
3. Select the project's `extension` folder.
4. Open your product in a normal HTTP or HTTPS tab. Click the extension, then **Capture this screen**.
5. Click the area of the screen to use as the hotspot. The screenshot is taken before the selection overlay appears. Press Esc to cancel.
6. Repeat for other screens. Reopen the extension and choose **Export captures**.
7. In the StartitUP editor, choose **Import capture** and select the downloaded JSON.

The extension requests `activeTab`, `scripting`, and `storage`; it does not request all-site browsing access. Captures remain in local browser storage until you export or clear them. Only the visible viewport is captured. Browser-internal pages and some protected pages cannot be captured. Review screenshots for private information before publishing. Very large captures can reach Chrome's local-storage quota; export and clear them between batches.

## Architecture

- **Frontend:** React 19, TypeScript, Vite, Lucide icons, custom responsive CSS.
- **Backend:** Express 5 on Node 24.
- **Database:** SQLite through Node's built-in `node:sqlite`; prepared statements, WAL mode, foreign keys, and transactional viewer transitions.
- **Persistence:** `data/startitup.sqlite`, created on first run. Screenshots are stored inside demo JSON as data URLs to keep this local project self-contained.
- **Capture:** Chrome Manifest V3 service worker, popup, and point-selection content script.
- **Tests:** Node's test runner for validation, isolation, authentication, versioning and analytics; Playwright with Chromium for full browser workflows.

```text
src/main.tsx          App, workspace, editor, demo player, analytics
src/style.css        Design system and responsive layouts
server/index.mjs     API, authentication, database, serving
server/insights.mjs  Pure analytics and suggestion engine
extension/           Chrome capture extension
public/samples/      Original fictional product screens
tests/               API tests and browser workflows
```

## Test

```sh
npm test
npm run build
npm run test:e2e
```

The browser tests use a separate database at `work/e2e.sqlite`. That database contains deliberate test fixtures, including synthetic friction signals; these are never inserted into the app's normal database. The test runner uses `/usr/bin/chromium` on Linux. To use a different installed Chromium executable, set `CHROMIUM_PATH` before running tests. To use Playwright's bundled browser instead, install it with `npx playwright install chromium` and remove the explicit `executablePath` setting in `playwright.config.ts`.

The automated tests exercise screenshot uploads and the extension's exported import format. They do **not** exercise clicking the extension icon in a real, user-operated Chrome session; verify the capture/install steps above in your local browser.

## Persistence and sharing

Stop the app before backing up the whole `data/` directory. Keep it outside Git. For deployment, use a persistent writable disk and a single Node process behind HTTPS. Relative API routes work on the same origin as the app. Published links are accessible wherever that running server is reachable: a localhost link is local to your machine. A private Codex Cloud preview additionally requires the environment owner's access; it is not a public CV deployment.

## Portfolio scope and next steps

This version supports screenshot-based tours, one hotspot and one outgoing destination per step. It does not clone a live DOM, edit the captured application's text, support multiple-choice branching, or record video. It provides personal workspaces, not team invitations or role-based team access. Account verification and password reset are not implemented. Analytics are anonymous and intentionally simple; automated traffic is not filtered. Rate limiting is in-process. Large-scale operation would benefit from object storage for screenshots, aggregated analytics, distributed rate limiting, email account recovery, and abuse controls.

The local sample and all branding assets were created for this project. Fonts use Google Fonts with system fallbacks; the app remains functional if that service is unavailable.

## A truthful CV description

> Built StartitUP, a full-stack interactive product-demo platform inspired by Storylane, with a visual hotspot editor, Chrome capture extension, versioned publishing, and anonymous engagement analytics. Implemented branching validation, account isolation, and a friction-analysis engine that surfaces actionable suggestions from viewer behavior.

Add measured results only after you actually measure them; do not claim customers, traffic, or improvements in conversion from the included fictional screens.
