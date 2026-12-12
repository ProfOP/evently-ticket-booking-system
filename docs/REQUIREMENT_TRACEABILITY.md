# Requirement traceability

Status reflects files, executed commands, Playwright runs, and screenshots in this workspace. See `test-reports/TEST_REPORT.md` for the final run summary.

| Assessment requirement | Implementation | Automated evidence | Status |
| --- | --- | --- | --- |
| Public registration and login | `backend/src/routes/auth.ts` | registration, duplicate email, generic login failure | PASS |
| Password hashes, normalized email, no public admin role | `backend/src/routes/auth.ts`, Prisma `User` | escalation attempt and stored hash assertion | PASS |
| JWT auth and role authorization | `backend/src/middleware/authenticate.ts` | protected event discovery and regular-user seat restriction | PASS |
| Protected upcoming event list | `backend/src/routes/events.ts` | protected list; direct API suite | PASS |
| Search by name/venue/category/date/price | `backend/src/routes/events.ts` | category, venue, price range integration assertions; date/name code path reviewed | PASS |
| Create/update unique event codes | `backend/src/routes/events.ts` | create duplicate, duplicate update, unchanged code update | PASS |
| Delete event with booking history preserves records | `backend/src/routes/events.ts` | booked event deletion returns 409 | PASS |
| Book tickets, price history, no past event | `backend/src/routes/bookings.ts` | ₹998 booking at ₹499 × 2; price update; past event and invalid quantity assertions | PASS |
| Atomic protection from concurrent oversell | `backend/src/routes/bookings.ts` | two concurrent 4-ticket requests for 5 seats: one success and one conflict | PASS |
| Add seats admin-only and positive | `backend/src/routes/bookings.ts` | role denial and admin seat addition | PASS |
| User booking history and cancellation | `backend/src/routes/bookings.ts` | owner check, history, concurrent double-cancel | PASS |
| Responsive React SPA and real API integration | `frontend/src` | production build, client tests, Playwright desktop flow, mobile viewport capture | PASS (mobile journey not exercised) |
| Admin create, edit, delete, seats UI | `frontend/src/pages/AdminPage.tsx` | Playwright organizer create/edit/add-seats/delete journey | PASS |
| TDD commit history and AI co-author attribution | `git log` | one red test commit followed by implementation commit; trailers checked in audit | PASS (limited red granularity, see walkthrough) |
| Persistent file-backed SQLite | `backend/prisma/schema.prisma`, migration | local seed and app API use persisted SQLite; integration suite uses isolated `test.db` | PASS |
| Prisma migration deploy | `backend/prisma/migrations/` | `npm run db:migrate` applied the committed migration locally | PASS |
| Backend/frontend automated tests | `backend/tests`, `frontend/src/services/api.test.ts` | see `test-reports/TEST_REPORT.md` | PASS |
| Coverage report | test command | `test-reports/coverage/` | PASS (backend coverage captured) |
| Lint, typecheck, production build | package scripts | see `test-reports/TEST_REPORT.md` | PASS |
| Playwright or browser end-to-end journeys | `e2e/` | see `test-reports/e2e-results.json`; user and organizer journeys | PASS |
| Actual screenshots | `screenshots/` | desktop events, mobile events, desktop organizer captures | PASS |
| Complete AI conversation history | `prompts/` | native Codex export included; local demo password redacted | PASS (review before public sharing) |
| Public repository or verified Git bundle | Git repository | `Yash-Pandey.bundle` created and `git bundle verify` reports okay | PASS (bundle available locally) |
| Candidate form, resume, and submission | external assessment form | not performed | MANUAL ACTION REQUIRED |
