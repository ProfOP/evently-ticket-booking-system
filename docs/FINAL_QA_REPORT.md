# Final QA report

**Verification date:** December 12, 2026. **Environment:** Windows, Node.js/npm workspaces, Express/Prisma, persistent SQLite, Chromium through Playwright. Final command results are copied from `test-reports/TEST_REPORT.md` after the final verification run.

## Connectivity investigation

At reproduction time, ports 4000 and 5173 had no listening entries and the unauthenticated health endpoint could not be reached. The development SQLite file still had the original seeded events. A fresh root `npm run dev` session logged the Express API listening at 4000 and Vite ready at 5173. With loopback access, health returned `ok` and `/events` returned HTTP 200. The real browser journeys subsequently loaded the nine SQLite-backed events. This identifies the observed issue as unavailable development services at reproduction time. The exact process state at the initial user report was not saved, so the historical cause cannot be established more precisely.

An independent dashboard defect was reproduced: the event count displayed zero while the request had failed. The failing component test was committed in `d11410d`; `c5ad56f` now separates network/server failure from successful empty results, hides the result count on failure, and offers Retry. Playwright aborts and restores a real API request and verifies that event cards appear after retry.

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
| Git and AI | Existing history preserved. Two additional test-first Red→Green cycles recorded. New AI-assisted commits carry Codex and ChatGPT trailers. Complete ChatGPT history is missing and the candidate reflection is pending. |

## TDD improvements

- `d11410d` → `c5ad56f`: false empty result on a failed event request → explicit recoverable request error.
- `50e219a` → `e63d5b3`: organizer edit time displayed in the browser's non-IST timezone → deterministic IST input and UTC submission.

The initial baseline's first “red” was a module-not-found failure, not seven independent business assertions. Do not overstate the original TDD granularity.

## Remaining limits

- The full ChatGPT conversation cannot be accessed here; it must be added by the candidate. The Codex native export must be refreshed after the final changes and redacted only for permitted personal data/paths/credentials.
- The candidate must write a personal AI workflow reflection and personally review the app/code.
- No public deployment or form submission was performed. No live URL is claimed.
- Bundle `Yash-Pandey.bundle` was regenerated from commit `8b18954` and verified. An isolated clone matched that HEAD, completed `npm ci`, migrated and seeded from scratch, passed 28 unit/component tests, built, and passed all three Playwright journeys. When the candidate adds ChatGPT history or personal reflection, they must commit those additions, regenerate the bundle, and repeat `git bundle verify`.
- Mobile testing is Chromium viewport-based, not a physical-device pass.
