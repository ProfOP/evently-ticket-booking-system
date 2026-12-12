# Final verification report

**Run date:** 12 December 2026. **Environment:** Windows 11, Windows PowerShell 5.1.26100.9818, Node.js v22.20.0, npm 10.9.3, npm workspaces, SQLite, Prisma 6, and Chromium through Playwright. Commands ran from the repository root unless stated otherwise. The application suite uses its own file-backed test database; the local development database was not reset.

## Application regression suite

| Check | Result |
| --- | --- |
| `npm test` | **PASS** — backend 19/19; frontend 13/13 (32 total) |
| `npm run test:coverage` | **PASS** — backend 19/19 |
| `npm run typecheck` | **PASS** — backend and frontend |
| `npm run lint` | **PASS** — backend and frontend |
| `npm run build` | **PASS** — backend TypeScript and frontend Vite production build |
| Playwright journeys | **PASS** — 3/3 in an isolated launcher-started fresh workspace (user booking flow, organizer flow, screenshot gallery); 1/1 user journey against the candidate's workspace |
| Prisma migrations and seed | **PASS** — test database migrated from scratch; the fresh workspace generated Prisma Client, created an administrator, and seeded nine future events |
| Launcher native-command check | **PASS** — `scripts/test-launcher-native.ps1`: stderr with exit 0 is captured; exit 7 is preserved |
| Launcher batch check | **PASS** — `scripts/test-launcher-batch.ps1`: six checks covering conflict reporting, nonzero exit code, listener preservation, and clean no-op shutdown |

The backend count increased from the previously reported 15 to 19 because four administrator/demo-seed safety tests were added. The full Playwright run was executed against a launcher-started isolated workspace whose path contains spaces, using its freshly seeded administrator. The candidate workspace's organizer credentials are not stored in the repository, so its local run covered the user journey.

Backend coverage (Vitest/v8):

- Statements: **83.51%** (228/273)
- Branches: **69.12%** (103/149)
- Functions: **84.21%** (48/57)
- Lines: **88.00%** (198/225)

The requested coverage thresholds of 85% statements, 80% branches, 85% functions, and 90% lines are not all met. Coverage output is in `test-reports/coverage/`; the latest full Playwright result is `test-reports/e2e-results.json`. The coverage totals changed from the earlier report because the testable seed catalogue module is now included.

## Windows launcher

Live results are in [`../docs/WINDOWS_LAUNCHER_QA.md`](../docs/WINDOWS_LAUNCHER_QA.md). Summary:

- Existing workspace start, backend/frontend readiness, duplicate-launch rejection, shutdown, repeated shutdown, restart, and database persistence: **PASS**.
- Fresh workspace with no dependencies/environment/database in a path containing spaces: **PASS**.
- Port conflict, partial-startup cleanup, stale metadata, and native-command handling: **PASS**.
- Existing administrator reuse and seed safety cases: **PASS**.
- Interactive first-administrator secure password prompt: **NOT VERIFIED / MANUAL ACTION REQUIRED**; it needs a real console. The generated environment, validation, and seed path were verified.
- Browser-opening command executed and logged; the visible browser window was not observed by the agent: **PARTIALLY VERIFIED**.

## Dependency audit

`npm audit` reported four high findings in the Prisma 6 development CLI transitive dependency chain (`deepmerge-ts` and `effect`, through `@prisma/config`). `npm audit --omit=dev` reported zero vulnerabilities. The available remediation requires the Prisma 7 major upgrade; no breaking upgrade was applied.

## Scope and limitations

Mobile flows were exercised at a 390×844 Chromium viewport; no physical-device check is claimed. No public deployment or assessment-form submission was performed. The ChatGPT share link, Codex export and share link, OpenCode/DeepSeek native export, and the candidate's AI reflection are integrated in the repository. The candidate must still personally review the code, confirm the share links, enter personal profile details, attach the resume, and submit the public repository link or bundle through the official form. See [`../docs/SUBMISSION_CHECKLIST.md`](../docs/SUBMISSION_CHECKLIST.md).
