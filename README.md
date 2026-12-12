# Event Ticket Booking System

**Evently** is an original full-stack event discovery and ticket booking system built for the Incubyte Software Craftsperson Apprenticeship assessment, “TDD Kata: Event Ticket Booking System.” The official assessment PDF is included at the repository root.

## Features

- Account registration and login with bcrypt password hashes and expiring JWTs.
- Authenticated event discovery and combined name, venue, category, date, and price filters.
- Administrator event creation, editing, deletion, and seat additions.
- Transactional ticket booking and cancellation, with inventory protection under concurrent requests.
- Per-user booking history with the price captured when each booking was made.
- Responsive React interface for event discovery, booking, history, and event management.
- Safe event deletion: events with any booking history return `409 EVENT_HAS_BOOKINGS`.

## Technology

- Node.js 22 or later, TypeScript, Express 5, Prisma 6, and SQLite.
- React 19, Vite 7, Tailwind CSS 4, React Router 7, and Lucide icons.
- Vitest, Supertest, React Testing Library, ESLint, and GitHub Actions.

## Architecture

The backend uses Express routers for authentication, events, and bookings. Zod validates request bodies and query parameters. Authentication middleware verifies JWT claims, and administrator operations use a separate role guard. The API maps database paise values to INR rupees at its boundary.

SQLite stores users, events, and bookings in a file under `backend/prisma/`. The initial Prisma migration is in `backend/prisma/migrations/`. Booking and cancellation use interactive database transactions with conditional updates and bounded retries for transient SQLite write conflicts. A booking retains `unitPricePaise` and `totalPricePaise`; cancellations update the booking row and restore its seat count in the same transaction.

The React app calls the real API through `frontend/src/services/api.ts`. The JWT is stored in `localStorage` for this assessment and cleared on logout or an expired-token response. This is convenient for a local SPA, but an XSS flaw could expose it; a production deployment should evaluate an HttpOnly, Secure, SameSite cookie session. Frontend route guards improve navigation only; backend middleware enforces access.

Event timestamps are stored as UTC instants. Requests must include an ISO 8601 offset (for example, `2027-01-15T18:00:00+05:30`). The interface displays times in India Standard Time. A booking is no longer allowed when `event.dateTime <= now`. Search date ranges are inclusive at both supplied instants; the client converts calendar dates to midnight and 23:59:59.999 in its local timezone before sending them.

Event edits set `seatsAvailable` to a new *remaining* inventory value. Use the add-seats operation for inventory increases. Event deletion is rejected when any confirmed or cancelled booking references the event, so history remains intact.

## Project structure

```text
backend/     Express API, Prisma schema and migrations, seed, tests
frontend/    React/Vite SPA and client tests
docs/        Project walkthrough, requirement traceability, and QA report
prompts/     Assessment prompt and native Codex conversation export
screenshots/ Actual desktop and mobile application captures
test-reports/ Test and coverage output
.github/     CI workflow
```

## Local setup

Prerequisites: Node.js 22+, npm 10+, and Python 3.10+ (the test helper uses Python's standard-library SQLite module to prepare an isolated test database). The regular application uses Prisma migrations; Python is only a test/bootstrap helper.

```powershell
npm ci
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` and replace `JWT_SECRET` with at least 32 random characters. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique local `ADMIN_PASSWORD` of at least 12 characters before seeding. The tracked environment example contains placeholders only.

```powershell
npm run db:migrate
npm run db:seed
npm run dev
```

The API is at `http://localhost:4000`; the SPA is at `http://localhost:5173`. The frontend reads `VITE_API_URL` from `frontend/.env` when set and otherwise uses `http://localhost:4000/api`.

Useful commands from the repository root:

```powershell
npm test
npm run test:coverage
npm run typecheck
npm run lint
npm run build
```

The backend test script drops and recreates only `backend/prisma/test.db`, then applies the same committed SQLite migration SQL before running API integration tests. It never uses the application database. For a development database without Prisma's migration history, `python backend/scripts/initialize-database.py` bootstraps the current schema once; prefer `npm run db:migrate` for ordinary new installs and later migrations.

## Administrator seed

The seed refuses to run without environment-provided admin credentials and does not promote public registrants. It upserts the administrator and creates five future demonstration events across Concert, Conference, Sports, Theatre, and Festival categories. It leaves existing seeded event inventory and prices untouched on subsequent runs.

## API

Successful responses use `{ "success": true, "data": ... }`; failures use `{ "success": false, "error": { "code", "message" } }`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create a USER account and issue a JWT |
| `POST /api/auth/login` | Public | Verify credentials and issue a JWT |
| `GET /api/events` | Authenticated | List upcoming events in chronological order |
| `GET /api/events/search` | Authenticated | Filter upcoming events using `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `GET /api/events/manage` | Admin | Organizer roster including past events |
| `POST /api/events` | Admin | Create an event |
| `PUT /api/events/:id` | Admin | Update event details |
| `DELETE /api/events/:id` | Admin | Delete only events with no booking records |
| `POST /api/events/:id/book` | Authenticated | Book one or more tickets |
| `POST /api/events/:id/add-seats` | Admin | Add positive whole-number inventory |
| `GET /api/bookings/me` | Authenticated | List only the caller's confirmed and cancelled bookings |
| `POST /api/bookings/:id/cancel` | Owner | Cancel before the event starts and restore inventory |
| `GET /api/health` | Public | Basic process health check |

Send protected requests with `Authorization: Bearer <token>`. Prices in request and response JSON are rupees with up to two decimal places; the database stores integer paise. Unknown request properties (including a supplied registration role or booking price) are ignored or rejected by the input schemas and never trusted.

## Tests and reports

The backend suite uses Supertest against the Express app and a file-backed SQLite test database. It covers authentication, authorization, duplicate event codes, search, price history, invalid quantities, past events, protected event history, cancellation, and concurrent booking/cancellation behavior. The frontend suite checks INR formatting and authenticated API error handling.

The `test-reports/` folder contains the executed test report, backend coverage output, and Playwright JSON results. The Playwright run exercises registration, booking, cancellation, and organizer create/edit/inventory/delete flows against the local app. Run it with `npm run test:e2e`; install Chromium first with `npx playwright install chromium` if needed. It expects the local database to be migrated and an administrator to be seeded, using `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` environment variables (the local development server may be reused).

## Screenshots

The captures in `screenshots/` were taken from the running app at desktop and mobile viewport sizes. The visual art is generated by local CSS; the UI does not depend on third-party event-photo URLs.

## Security and design decisions

- bcrypt hashes are stored; API user objects omit hashes.
- Public registration always creates the `USER` role.
- JWTs have an environment-configured secret and expiration.
- Helmet, request-size limits, configured CORS, and login/registration rate limits are enabled.
- Prisma's unique constraints protect email and event codes; SQL checks protect non-negative prices/inventory and positive booking quantities.
- Booking, cancellation, and seat additions use database transactions.
- Booking history is preserved by restricting event deletion after any booking exists.
- No secret or real demo password is tracked. Seed credentials must be supplied by the local operator.

## My AI Usage

OpenAI Codex assisted with reading and mapping the assessment, project setup, design, test creation, implementation, debugging, and documentation. The candidate should review the generated code, run the project, understand the transaction and authorization paths, and complete this reflection in their own words before submission. AI assistance must not be presented as independent authorship. Commits that used Codex include the required co-author trailer.

**Draft workflow reflection for the candidate to personalize:** Codex sped up initial scaffolding and helped iterate across the API, interface, and test suite. The biggest benefit was getting fast feedback while working through transactional inventory rules and browser flows. The tradeoff was needing to inspect generated changes closely, correct issues found by tests and browser runs, and verify that claims in the handover matched actual results. This draft describes the tool's contribution; the candidate should edit it to reflect their own experience and be ready to explain the code.

The exact assessment prompt supplied for this work is retained in `prompts/assessment-implementation-prompt.txt`. `prompts/openai-codex-conversation.json` is the native Codex thread export; the local demo password is redacted. Review it for personal information and confirm the assessment's AI-history format before sharing publicly.

## Known limitations

- No payment provider, email delivery, or seat map is included; bookings confirm directly as the assessment describes.
- Playwright checks cover desktop flows; the mobile screenshot verifies the responsive discovery layout, not a full mobile booking journey or physical device.
- `npm audit` reports four high findings in the Prisma 6 development CLI dependency chain. Current remediation requires a Prisma major upgrade; runtime dependency audit findings were not reported. Review before production use.
- The assessment form, public repository publication, resume upload, and final submission remain candidate actions.
- SQLite is appropriate for this local kata; a production multi-instance deployment would need a shared transactional database.

## Submission

The repository is packaged as `Yash-Pandey.bundle` in the workspace root and was verified with `git bundle verify`. Upload it through the assessment form, or publish the repository and share its public link:

```powershell
git bundle create Yash-Pandey.bundle --all
git bundle verify Yash-Pandey.bundle
```

Do not add the bundle to Git. The candidate must verify the final public link or upload, include complete AI chat history, complete the AI reflection, and submit the form before the stated assessment deadline.
