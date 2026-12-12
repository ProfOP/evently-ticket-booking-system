# Project walkthrough

This guide describes the implementation as it exists in Evently. Review the referenced source before the interview and explain that OpenAI Codex assisted with the implementation and that a DeepSeek V4.1 Flash Free continuation completed and verified the Windows launcher.

## Starting the application

On Windows, double-click `Start-Evently.bat` for the one-click path: it checks prerequisites and dependencies, creates or validates `backend/.env`, migrates and seeds only when needed, starts both apps, verifies both services, and opens the browser. Use `Stop-Evently.bat` to stop only the tracked Evently process tree. See [`WINDOWS_LAUNCHER_QA.md`](WINDOWS_LAUNCHER_QA.md) for the verified scenarios and the manual first-administrator prompt step.

The manual path is still supported. From the repository root, install npm dependencies, set `backend/.env`, run the Prisma migration and the seed, then start both apps with `npm run dev`. The frontend runs on port 5173 and the Express API on port 4000. Detailed setup is in the root README.

In the manual path, `backend/scripts/prepare-db.mjs` creates the SQLite file at the path configured in `DATABASE_URL` before Prisma migrations. The root `concurrently` command starts both development processes and stops its sibling if one exits. It does not install dependencies, migrate, or seed automatically; those steps are explicit so manual startup never silently mutates application data. The one-click launcher performs those steps itself, but still never resets the database.

### Reported connectivity error

At the start of the final pass, neither port 4000 nor 5173 had a listening process, the `/api/health` request could not reach an API, and the user reported Evently's network-error screen. The local SQLite file still contained five seeded records. This evidence points to the development services not running at the time; it did not establish an API-base-URL or CORS defect. A fresh `npm run dev` session logged the API on port 4000 and Vite on port 5173. An elevated loopback request returned `{"status":"ok"}`, the frontend route returned HTTP 200, and Playwright loaded the nine seeded events through the real API. The exact process state at the candidate's original report time was not preserved, so the cause is stated as the observed missing server process during reproduction, not as certainty about earlier conditions.

The UI also had an independent defect: its initial empty array rendered “0 events to explore” at the same time as the network error. The `EventsPage` regression test reproduced that state; `requestEvents` now distinguishes connectivity failures from server errors, suppresses result counts until a successful response, and exposes Retry. The screenshot script aborts the real API request to verify the visible recovery action, then restores the route and confirms event cards return.

## Request flow

1. `backend/src/app.ts` configures Helmet, CORS, JSON size limits, request logging, and routers.
2. Each route parses inputs with Zod and calls Prisma.
3. `backend/src/middleware/authenticate.ts` verifies a bearer JWT and attaches the user ID and role to the request.
4. Admin routes pass through `requireAdmin`; cancellation also checks booking ownership in the backend transaction.
5. `backend/src/middleware/error-handler.ts` maps validation and domain errors into a consistent JSON response.
6. `frontend/src/services/api.ts` attaches the JWT, parses response envelopes, and clears client auth after a 401.

## Authentication and authorization

Registration normalizes email and hashes passwords with bcrypt. It does not accept a role field; Prisma explicitly creates a `USER`. Login returns a signed expiring token and a safe public user object. A seed script initializes an administrator from environment variables. `ProtectedRoute` hides unauthorized UI, while backend middleware remains authoritative.

## Data model

The Prisma schema in `backend/prisma/schema.prisma` defines:

- `User`: unique normalized email, role, and password hash.
- `Event`: unique event code, UTC start time, INR price stored as integer paise, and available-seat count.
- `Booking`: user/event foreign keys, ticket count, status, cancellation time, and unit/total prices captured in paise.

Foreign keys restrict event deletion when booking history exists. The API exposes rupees; `backend/src/utils/money.ts` converts to and from paise at the boundary.

## Event search

`GET /api/events/search` builds a Prisma `where` object from validated optional filters. It always excludes events whose start instant is at or before the current time, sorts chronologically, and leaves sold-out upcoming events visible. String queries use Prisma's parameterized `contains`; no raw SQL is assembled from user input.

The dashboard's event-name field is intentionally labeled “Search event names”; venue has its own filter. Date inputs are interpreted as IST calendar dates, regardless of the browser timezone, and converted to UTC instants. `frontend/src/utils/date.ts` keeps organizer form input consistent with the same IST display.

## Booking transaction

Read `backend/src/routes/bookings.ts`, especially the `POST /events/:id/book` handler. It opens a transaction, validates the event state and inventory, then uses a conditional `updateMany` that decrements seats only while the event is upcoming and has enough seats at the observed ticket price. It creates the booking with captured prices in the same transaction. If either step fails, the transaction rolls back. A bounded retry handles transient SQLite lock errors. This is the most important implementation to understand deeply before the interview.

Cancellation uses a transaction too. It checks the booking owner, confirmed status, and event start time, conditionally changes the booking once, and restores its exact ticket count. A failed second cancellation changes neither status nor inventory. The concurrency integration tests exercise competing booking and cancellation calls.

## Admin inventory and event lifecycle

`POST /api/events/:id/add-seats` accepts only a positive integer and increments inventory atomically. Event editing sets the remaining seat inventory directly; the organizer UI labels the seat count and directs inventory increases to the dedicated endpoint. `GET /api/events/manage` supplies the admin's complete roster, including past events. An event with any booking record cannot be deleted.

## Tests and TDD examples

Backend API tests are in `backend/tests/app.test.ts`; administrator and demo-data seed safety tests are in `backend/tests/seed.test.ts`. They run against `backend/prisma/test.db`, separate from the application database; test files run sequentially because they share that file. The test script applies the real migration to the isolated database. Frontend service tests are in `frontend/src/services/api.test.ts`; page and dialog component tests are alongside `EventsPage.tsx`, `AdminPage.tsx`, and `ConfirmDialog.tsx`. `e2e/booking.spec.ts` covers user and organizer workflows; `e2e/screenshots.spec.ts` captures the app's page and interaction states. The Windows launcher has separate checks in `scripts/test-launcher-native.ps1` and `scripts/test-launcher-batch.ps1`.

The initial implementation history includes an API test checkpoint that failed at module loading because the app module did not yet exist; it was not seven behavioral assertions failing independently. The final pass adds two independently recorded Red→Green cycles. `90b25d5` adds request-state UI tests that failed because the dashboard displayed zero results after an API error; `b3f7fbe` adds the error/empty separation and retry. `05f3b70` adds an organizer time-zone test that failed because an event at 18:30Z was shown as 18:30 local input instead of midnight IST; `90de5cc` formats and submits the wall time deterministically in IST. Other tests added after existing passing behavior are additional coverage, not claimed as Red stages.

## Engineering tradeoffs

- SQLite is simple to install and persist for the kata; multi-instance production hosting needs a shared database.
- The schema keeps monetary arithmetic exact through integer paise.
- Direct event edits can set remaining seats. Adding seats goes through a separate positive-only operation.
- Browser JWT storage uses localStorage for a simple SPA flow; production should assess HttpOnly cookies and CSRF protections.
- Events with booking history cannot be deleted, prioritizing audit/history integrity over hard-delete convenience.
- Seed events use dates relative to seed time, making them useful after the deadline.

## Candidate discussion preparation

**Question 1: proud code contribution.** The candidate should select code they personally understand and can honestly describe. Evently's booking transaction is a useful review topic, but it was AI-assisted; do not describe it as independently authored. Discuss the problem it solves, the transaction boundary, an improvement such as moving to a shared production database or adding idempotency keys, and exactly how AI contributed.

**Question 2: a production feature fails for 1 in 20 users with no errors.** Start by establishing impact and exact conditions, ask affected users for timing/device/browser/account/network details, and compare affected and unaffected environments. Reproduce with a small matrix, inspect server and client logs, add request correlation IDs and structured error reporting without logging secrets, compare network traces and feature flags, state a testable hypothesis, and add a regression test once the failure is understood.

**Question 3: an unfamiliar framework, due in three days.** On day one, clarify acceptance criteria and deliverables, identify risky unknowns, read the official quick-start and relevant API documentation, timebox a small end-to-end proof of concept, test one critical integration, write down assumptions and open questions, request early feedback, then split the remaining work into a sequenced plan with a buffer for validation.

The candidate must personalize these discussion points and complete their own AI-use reflection. This document is a preparation aid, not a claim of independent authorship.

## Five files to study

1. `backend/src/routes/bookings.ts` — the booking/cancellation transaction boundary and returned DTOs.
2. `backend/src/routes/events.ts` — validation, search filters, event lifecycle, and uniqueness errors.
3. `backend/src/middleware/authenticate.ts` — bearer-token validation and admin authorization.
4. `frontend/src/pages/EventsPage.tsx` — request/loading/error/empty state, filtering, and booking interaction.
5. `backend/prisma/schema.prisma` — persistent data model, uniqueness, indexes, and relation policy.

## Five important code paths

- `authenticate` and `requireAdmin` in `backend/src/middleware/authenticate.ts` verify token claims and enforce the organizer boundary.
- `eventRouter.get('/search')` in `backend/src/routes/events.ts` validates and combines all search filters.
- `bookingRouter.post('/events/:id/book')` in `backend/src/routes/bookings.ts` checks inventory, conditionally decrements seats, and records prices atomically.
- `bookingRouter.post('/bookings/:id/cancel')` changes booking status once and restores the exact inventory inside a transaction.
- `requestEvents` in `frontend/src/pages/EventsPage.tsx` preserves loading, error, retry, successful-empty, and successful-results states.

## Questions to prepare for

- Why does the booking transaction compare the observed price and seat count during its conditional update? Explain stale-state handling and retry behavior.
- Why store both `unitPricePaise` and `totalPricePaise` on a booking? Explain historical pricing and exact integer arithmetic.
- Why are cancelled bookings retained and events with booking records protected from deletion? Explain audit/history integrity.
- How does the app distinguish a network outage from a successful empty list? Explain the request-state regression and retry test.
- What changes before production? Discuss shared database deployment, session cookie security, idempotency, observability, and broader accessibility/device testing.

Codex generated substantial portions of the project. The candidate should describe what they personally reviewed or changed, and should only claim authorship that accurately reflects their contribution.
