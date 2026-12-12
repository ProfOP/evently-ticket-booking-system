# Final QA report

**Verification date:** December 12, 2026. **Environment:** Windows, Node.js/npm workspaces, Express/Prisma, persistent SQLite, Chromium through Playwright. Final command results are copied from `test-reports/TEST_REPORT.md` after the final verification run.

## Connectivity investigation

At reproduction time, ports 4000 and 5173 had no listening entries and the unauthenticated health endpoint could not be reached. The development SQLite file still had the original seeded events. A fresh root `npm run dev` session logged the Express API listening at 4000 and Vite ready at 5173. With loopback access, health returned `ok` and `/events` returned HTTP 200. The real browser journeys subsequently loaded the nine SQLite-backed events. This identifies the observed issue as unavailable development services at reproduction time. The exact process state at the initial user report was not saved, so the historical cause cannot be established more precisely.

An independent dashboard defect was reproduced: the event count displayed zero while the request had failed. The failing component test was committed in `90b25d5`; `b3f7fbe` now separates network/server failure from successful empty results, hides the result count on failure, and offers Retry. Playwright aborts and restores a real API request and verifies that event cards appear after retry.

## Functional verification

| Area | Result and evidence |
| --- | --- |
| Application startup and health | `npm run dev` starts both processes; `/api/health` returned `ok` and Vite served HTTP 200. In an isolated bundle clone, `npm ci`, migration, seed, tests, build, and browser journeys all passed. |
| Database and seed | Existing SQLite data was preserved. Migration status is applied. Repeatable seed contains nine future events, including one sold-out event; existing inventory is not overwritten. |
| Authentication | API tests cover registration, duplicate registration, invalid credentials, role escalation, malformed and expired JWT. Playwright covers registration, logout/re-login, and admin sign-in. |
| Discovery and search | API tests cover name, venue, category, combined filters, inclusive date/price bounds, invalid ranges, upcoming-only list, and sold-out visibility. Component/Playwright checks cover search, category, empty result, and clearing filters. |
| Booking and inventory | API tests cover quantity validation, exact remaining seats, price history, past/nonexistent event, insufficient inventory, and competing reservations. Browser flow books two tickets and verifies the resulting record. |
| Cancellation | API tests cover ownership, one-time restoration under concurrent cancellation, and no cancellation after event start. Desktop/mobile browser journeys confirm and display cancellation. |
| Organizer | Chromium UI creates, edits, adds seats, and deletes an eligible event. Protected event-history deletion is covered by API integration tests. Mobile organizer dashboard and dialogs are captured. |
| Request states | Component tests verify loading, connectivity/server failure, retry, and true empty responses. An actual API abort produces the connectivity screenshot. |
| Date and timezone | Name/venue/date/price filters and calendar-to-IST conversion are tested. A regression test failed when an organizer edit showed UTC local time in a Los Angeles timezone; event editor now displays/submits IST deterministically. |
| Security boundaries | Password hashes and public user shape, role escalation, authentication, admin role denial, ownership, invalid/expired tokens, helmet/CORS/rate limit configuration reviewed or tested. JWT remains in localStorage, a documented production tradeoff. |
| Accessibility | Forms use labels and alerts/status roles. Confirmation dialogs focus a safe action, trap Tab, close with Escape, and have component tests. This is not a full WCAG audit. |
| Responsive/browser checks | Desktop 1440×900 and mobile 390×844 user flows run. Physical devices and the 768/1024/1920 breakpoints are not separately verified. |
| Documentation/screenshots | README embeds actual captures. Full 48-image inventory is indexed in `screenshots/README.md`; screenshots include empty/error states, dialogs, and desktop/mobile workflows. |
| Dependency audit | Current `npm audit`: four high findings in Prisma 6 development CLI transitive dependencies (`deepmerge-ts` and `effect` via `@prisma/config`). `npm audit --omit=dev`: zero. Audit remediation points to Prisma 7, a breaking upgrade not taken. |
| Git and AI | Existing development history preserved: commit messages, authors, dates, TDD sequence, and AI co-author trailers remain. The official assessment PDF and extracted text were removed from all history before the first public push, which changed commit hashes. The ChatGPT share link, Codex export and share link, OpenCode/DeepSeek native export, and the candidate reflection are integrated with documented redactions. |

## Windows launcher continuation

The final continuation completed and verified the one-click Windows launcher inherited from OpenAI Codex. The candidate can double-click `Start-Evently.bat` to check prerequisites and dependencies, create or validate local configuration, generate Prisma Client, apply migrations, seed only when needed, start both services, verify `http://localhost:4000/api/health` and `http://localhost:5173`, and ask Windows to open the browser. `Stop-Evently.bat` stops only the verified Evently process tree.

Live checks passed for existing-workspace startup, duplicate-launch rejection, normal and repeated shutdown, restart, database persistence, existing-administrator reuse, a fresh workspace with no dependencies/configuration/database in a path containing spaces, port conflicts, partial-startup cleanup, stale process metadata, and native stdout/stderr/exit-code handling. The fresh workspace also passed all three Playwright journeys (3/3) against the launcher-started app. The hidden first-administrator secure password prompt requires a real Windows console and remains a manual acceptance step; the generated environment and the same seed path were verified. The browser-opening command was executed and logged, but the agent could not observe the physical browser window. Full evidence and limitations are in [`WINDOWS_LAUNCHER_QA.md`](WINDOWS_LAUNCHER_QA.md).

The final regression run passed 19/19 backend tests and 13/13 frontend tests (32 total), plus lint, type checking, production build, and the launcher integration checks. Backend coverage is now 83.51% statements, 69.12% branches, 84.21% functions, and 88.00% lines.

## TDD improvements

- `90b25d5` → `b3f7fbe`: false empty result on a failed event request → explicit recoverable request error.
- `05f3b70` → `90de5cc`: organizer edit time displayed in the browser's non-IST timezone → deterministic IST input and UTC submission.

The initial baseline's first “red” was a module-not-found failure, not seven independent business assertions. Do not overstate the original TDD granularity.

## Public repository and history

The public repository is live at <https://github.com/ProfOP/evently-ticket-booking-system> on the `main` branch. The official assessment PDF and extracted assessment text were removed from every commit before the first push, because the assessment document is not redistributed. Commit messages, authors, dates, the TDD sequence, and AI co-author trailers were preserved; the resulting commit hashes differ from the pre-publication local history.

Post-publication checks confirmed public visibility, the 25-commit history, README rendering, the embedded screenshot links, and the complete 48-image gallery. The GitHub Actions CI workflow completed successfully for the initial publication commit (`49035365613`). Secret scanning, push protection, Dependabot alerts and security updates, and private vulnerability reporting are enabled. The final bundle, the local `HEAD`, and `origin/main` all point to the same commit.

## Remaining limits

- The ChatGPT history is available through the supplied share link rather than a native JSON export; the candidate should confirm that the link opens in a signed-out browser and refresh it if the conversation continued.
- The candidate must personally review the application and ensure they can explain the documented code paths.
- No public deployment is claimed. The public GitHub repository is the submission artifact; the Google Form, profile details, and resume upload remain candidate actions.
- The Git bundle is regenerated after the final publication commits, verified with `git bundle verify`, and cloned into an isolated directory to confirm the launcher files and history.
- The official assessment PDF and extracted text are intentionally excluded from the public repository and its Git history; they remain available locally to the candidate.
- Mobile testing is Chromium viewport-based, not a physical-device pass.
