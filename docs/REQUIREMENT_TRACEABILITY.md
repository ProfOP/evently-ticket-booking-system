# Requirement traceability

Source of truth: the four-page Incubyte assessment brief, retained locally and not redistributed in the public repository. Automated evidence is separated from browser/manual evidence. Final command counts are in [`test-reports/TEST_REPORT.md`](../test-reports/TEST_REPORT.md); browser capture inventory is in [`screenshots/README.md`](../screenshots/README.md).

| Official requirement | Implementation | Verification evidence | Status |
| --- | --- | --- | --- |
| Node.js/TypeScript REST backend | Express app and routers | `npm run build`, API integration suite | PASS |
| Persistent database, not in-memory | Prisma schema and SQLite file | Local migration/seed and actual app API; tests use separate file DB | PASS |
| `POST /api/auth/register` | `backend/src/routes/auth.ts` | API tests for registration, duplicate, role escalation; browser registration | PASS |
| `POST /api/auth/login` | `backend/src/routes/auth.ts` | API tests for invalid credentials; browser logout/re-login | PASS |
| `POST /api/events` admin only | `backend/src/routes/events.ts` | Browser organizer create and admin integration tests | PASS |
| `GET /api/events` upcoming list | `backend/src/routes/events.ts` | Auth integration tests; actual nine-event browser list | PASS |
| `GET /api/events/search` all requested filters | `backend/src/routes/events.ts`, `EventsPage.tsx` | Combined name/venue/category/date/price and inclusive boundary integration test; IST component test; browser search/category filter | PASS |
| `PUT /api/events/:id` admin only | `backend/src/routes/events.ts` | Duplicate code and price-history tests; browser edit | PASS |
| `DELETE /api/events/:id` admin only | `backend/src/routes/events.ts` | Booking-history restriction integration test; browser eligible delete dialog/flow | PASS |
| `POST /api/events/:id/book` authenticated | `backend/src/routes/bookings.ts` | Valid/invalid/oversell/price tests; browser multi-ticket booking | PASS |
| `POST /api/events/:id/add-seats` admin only | `backend/src/routes/bookings.ts` | Role denial and inventory tests; browser desktop/mobile add-seats flows | PASS |
| `GET /api/bookings/me` owner scope | `backend/src/routes/bookings.ts` | API history and ownership tests; browser history and empty history | PASS |
| `POST /api/bookings/:id/cancel` owner and before start | `backend/src/routes/bookings.ts` | Owner, repeat, and concurrent cancellation tests; browser confirmation/cancel flow | PASS |
| Unique event code on create/update | Event create/update validators and unique DB index | Duplicate creation and update integration tests | PASS |
| Invalid booking leaves inventory unchanged | Booking schema/transaction | Zero, negative, fractional, text, null, and oversell tests inspect DB state | PASS |
| Past/sold-out event behavior | Event and booking routes, `EventCard` | Past booking rejection, sold-out list visibility/book rejection, browser sold-out capture | PASS |
| Historical booking price and timestamp | Booking paise fields and DTO | Price-change integration test; browser history displays stored booking total | PASS |
| React, HTML, CSS, Tailwind SPA | `frontend/src`, Vite Tailwind plugin | Production build and browser routes | PASS |
| Register/login, event dashboard, search/filter, booking, history/cancel | Frontend pages/components | Component tests and Chromium flows; see test report | PASS |
| Admin add/update/delete event and add seats | `frontend/src/pages/AdminPage.tsx` | Desktop and mobile browser create/edit/add/delete journey | PASS |
| Responsive, visually usable application | Responsive styles and page components | 390×844 mobile full user journey; desktop 1440×900 captures | PARTIALLY VERIFIED (physical device and 768/1024/1920 breakpoints not separately tested) |
| Database migration and repeatable seed | `backend/prisma/migrations`, `prepare-db.mjs`, `seed.ts` | Fresh test DB migration; app migration says no pending; nine future seed rows and sold-out row verified | PASS |
| One-click Windows launcher | `Start-Evently.bat`, `Stop-Evently.bat`, `scripts/Evently-Launcher.ps1`, `scripts/Evently-Services.ps1` | Existing-workspace start, readiness, duplicate launch, shutdown/restart, fresh workspace in a path with spaces, port conflict, partial-failure cleanup, stale metadata | PASS (hidden first-administrator password prompt needs a real console: manual step) |
| Seed safety for administrator and demo data | `backend/src/seed/catalogue.ts`, `backend/tests/seed.test.ts` | Four regression tests: fresh admin/events, preserve existing admin, reject ordinary-user promotion, preserve inventory/prices/bookings | PASS |
| TDD/red-green history | Git commits `90b25d5` to `b3f7fbe`, `05f3b70` to `90de5cc`, and the launcher batch-exit-code test/fix | New tests were observed failing before their fixes: false empty dashboard, UTC editor display, and lost batch exit code; the SQLite parallel-test failure was reproduced and fixed | PASS (genuine Red-Green cycles; original baseline first red was module-load failure) |
| AI co-authorship in AI-assisted commits | Git commit messages | New commits checked for OpenAI Codex, ChatGPT, and DeepSeek V4.1 Flash Free trailers | PASS |
| Complete AI tool history | `prompts/` | ChatGPT share link (HTTP 200 verified), Codex native export and share link, rendered Codex export, DeepSeek/OpenCode native export, and documented redactions | PASS (share link verified; refresh if the conversation continued) |
| Candidate-authored AI reflection | README “My AI Usage” | Full first-person reflection integrated from the candidate's source text, including tools, workflow, verification, limitations, and lessons | PASS |
| README setup/API/test/screenshots/AI usage | `README.md` | Local setup executed; screenshots embedded; API table covers official endpoints; reflection integrated | PASS |
| Test report | `test-reports/TEST_REPORT.md` | Actual commands/results recorded after final run | PASS |
| Final application screenshots | `screenshots/` | 45 generated named captures plus 3 initial captures; indexed and embedded | PASS |
| Public GitHub repository | <https://github.com/ProfOP/evently-ticket-booking-system> | Public visibility, README rendering, embedded screenshots, 48-image gallery, 25-commit history, and a successful CI run verified after publication | PASS |
| Verified Git bundle backup | `Yash-Pandey.bundle` | `git bundle verify`; isolated clone; HEAD matches the final commit; no runtime or secret files included | PASS |
| Optional deployment | No deployment configured | Not authorized/attempted; no live URL claimed | NOT VERIFIED (optional) |
| Google Form, personal profile fields, resume, final submission | External form | Not performed | MANUAL ACTION REQUIRED |
