# Verification report

Run on December 12, 2026, from the repository root with the local SQLite database and seeded administrator.

| Check | Result |
| --- | --- |
| `npm test` | PASS — backend 10/10; frontend 3/3 |
| `npm run test:coverage` | PASS — backend 10/10 |
| `npm run typecheck` | PASS — backend and frontend |
| `npm run lint` | PASS — backend and frontend |
| `npm run build` | PASS — TypeScript compilation and Vite production bundle |
| `npm run test:e2e` | PASS — 2/2 Playwright journeys, including user booking/cancellation and admin create/edit/add-seats/delete |
| Prisma `migrate deploy` and seed | PASS — local application database |

Backend coverage from the v8 report:

- Statements: 79.75% (193/242)
- Branches: 62.12% (82/132)
- Functions: 78.84% (41/52)
- Lines: 85.42% (170/199)

Coverage output is in `test-reports/coverage/`; Playwright's machine-readable result is `test-reports/e2e-results.json`. Actual application captures are in `screenshots/`.

The Playwright user journey creates a temporary account and cancels its booking. Temporary E2E users and their booking rows were removed from the local demo database after verification; the admin journey deletes its temporary event.

## Dependency audit note

An earlier online `npm audit` reported four high findings in Prisma 6's development CLI dependency chain. Updating those findings requires a Prisma major upgrade. The final recheck could not reach the npm audit endpoint because network DNS was unavailable, so this report does not claim a fresh audit. Review `npm audit` when network access is available and before production use.

## Scope

The mobile evidence is a 390×844 browser viewport screenshot of event discovery. The full interactive journeys ran in desktop Chromium; no physical-device or full mobile booking journey is claimed. The build and local checks do not publish the app or submit the assessment.

The repository was packaged as `Yash-Pandey.bundle`; `git bundle verify` confirmed the bundle contains the complete local history. The candidate still needs to upload it through the assessment form or publish a public repository and provide the corresponding link.
