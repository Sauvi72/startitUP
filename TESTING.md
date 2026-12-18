# Verification record

Tested in the supplied Linux cloud environment using Node 24.22.3 and installed Chromium. These results are local verification, not production scale or conversion benchmarks.

- `npm run build`: TypeScript check and optimized Vite build pass.
- `npm test`: **14 checks pass**, including draft validation, analytics rules, private ownership, authentication, guest conversion, conflicting saves, stable published snapshots, branching, back navigation, idempotent completion, version isolation, unpublishing, and cascading deletion.
- `npm run test:e2e`: **4 browser workflows pass**:
  1. Controlled friction fixtures produce all three insight types and link to the correct editor step.
  2. Create → edit → branch → save → preview → publish → anonymous playback → complete → analytics → unpublish.
  3. Screenshot upload → extension-format capture import → reload persistence → search.
  4. A 390px mobile workspace, editor, and player fit without horizontal overflow.
- `npm audit`: no known dependency vulnerabilities reported at verification time.
- Desktop and mobile screenshots were inspected. Hotspots use the screenshot's actual rendered dimensions to preserve positioning.

The capture extension's real Chrome toolbar interaction has **not** been tested automatically. Its JSON import path is tested, and manual install/capture instructions are in README.md. There are no external AI APIs to configure; improvement suggestions are deterministic rules with explanations.

Production deployment, load testing, recovery email, and team collaboration are outside this version's scope. The app runs with personal workspaces and local SQLite persistence.
