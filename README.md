# Evently — Event Ticket Booking System

![CI](https://github.com/ProfOP/evently-ticket-booking-system/actions/workflows/ci.yml/badge.svg)

Evently is a full-stack event discovery and ticket booking system built for the Incubyte Software Craftsperson Apprenticeship assessment. It gives attendees a responsive way to discover upcoming events, search and filter them, book tickets, review booking history, and cancel bookings. It gives administrators a protected workspace to create, edit, and delete events and to add seat inventory.

The application is implemented with Node.js, TypeScript, Express, Prisma, SQLite, React, Vite, and Tailwind CSS. It includes JWT authentication, transactional booking and cancellation, concurrent-inventory protection, automated backend and frontend tests, Playwright browser journeys, a one-click Windows launcher, and a GitHub Actions CI workflow.

## Project Overview

Evently serves two roles:

- **Attendees** can register, sign in, browse upcoming events, combine search filters, book one or more tickets, view only their own booking history, and cancel eligible bookings.
- **Administrators** can manage the event catalogue, add seats, and review events that are still upcoming or already past.

The project focuses on correctness at the boundaries that matter for a booking system: authentication and role checks, input validation, historical pricing, seat inventory, transactional updates, cancellation ownership, and safe event deletion.

## Key Features

### Attendee features

- Account registration and login with bcrypt password hashes and expiring JWTs.
- Upcoming-event discovery with name, venue, category, date, and price filters.
- Combined, case-insensitive search with inclusive date and price boundaries.
- One-or-more ticket booking with live seat availability.
- Booking history scoped to the signed-in user.
- Cancellation before the event starts, with seat inventory restored.
- Historical booking totals preserved after an administrator changes an event price.
- Responsive desktop and mobile layouts.
- Clear loading, empty, validation, unauthorized, and connectivity-error states with retry.

### Administrator features

- Protected administrator dashboard and event roster.
- Create, edit, and delete events.
- Add positive whole-number seat inventory.
- See past and upcoming events in the management view.
- Safe deletion: events with any booking history cannot be removed.

### Engineering features

- Express 5 REST API with Zod request validation.
- Prisma 6 schema, committed migration, deterministic seed, and seed-safety checks.
- Interactive SQLite transactions with conditional inventory updates and bounded retries.
- Backend integration tests with Vitest and Supertest.
- Frontend component and service tests with Vitest and React Testing Library.
- Playwright user, organizer, error-recovery, and screenshot journeys.
- One-click Windows startup and shutdown scripts.
- GitHub Actions verification workflow.
- 48 reproducible application screenshots.

## Application Screenshots

### Event discovery

![Evently discovery with the seeded event list](screenshots/desktop/04-event-dashboard-full-page.png)

![Event search results](screenshots/desktop/05-event-search-results-desktop.png)

![Evently discovery at mobile size](screenshots/mobile/33-event-dashboard-full-page-mobile.png)

### Booking workflow

![Multiple ticket booking dialog](screenshots/desktop/11-booking-multiple-tickets-desktop.png)

![Booking history](screenshots/desktop/13-my-bookings-desktop.png)

![Cancelled booking retained in history](screenshots/desktop/16-cancelled-booking-desktop.png)

### Administrator workflow

![Organizer dashboard and event roster](screenshots/desktop/18-admin-dashboard-desktop.png)

![Organizer event creation form](screenshots/desktop/20-admin-create-event-desktop.png)

![Mobile organizer dashboard](screenshots/mobile/41-admin-dashboard-mobile.png)

### Error and recovery states

![Recoverable API connectivity error](screenshots/desktop/26-connectivity-error-desktop.png)

See [`screenshots/README.md`](screenshots/README.md) for the complete 48-image gallery and descriptions. Desktop captures use a 1440×900 viewport; mobile captures use 390×844.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 22 or later, npm 10 or later |
| Language | TypeScript |
| Backend | Express 5, Zod, JWT, bcryptjs, Helmet, CORS, express-rate-limit, Pino |
| Data | Prisma 6, SQLite, committed migration |
| Frontend | React 19, Vite 7, Tailwind CSS 4, React Router 7, Lucide icons |
| Backend tests | Vitest, Supertest, v8 coverage |
| Frontend tests | Vitest, React Testing Library, jsdom |
| Browser tests | Playwright with Chromium |
| Automation | GitHub Actions, PowerShell launcher scripts |

## Architecture

```mermaid
flowchart LR
  Browser[React SPA<br/>Vite + Tailwind] -->|Bearer JWT / JSON| API[Express API]
  API --> Auth[JWT and role middleware]
  API --> Validation[Zod validation]
  API --> Prisma[Prisma transactions]
  Prisma --> DB[(Persistent SQLite file)]
  API -->|Validated responses| Browser
```

The backend uses Express routers for authentication, events, and bookings. Zod validates request bodies and query parameters. Authentication middleware verifies JWT claims, and administrator operations use a separate role guard. The API maps database paise values to INR rupees at its boundary.

SQLite stores users, events, and bookings in a file under `backend/prisma/`. Booking and cancellation use interactive database transactions with conditional updates and bounded retries for transient SQLite write conflicts. A booking retains `unitPricePaise` and `totalPricePaise`; cancellation updates the booking row and restores its seat count in the same transaction.

The React app calls the real API through `frontend/src/services/api.ts`. For this local assessment, the JWT is stored in `localStorage` and cleared on logout or an expired-token response. A production deployment should evaluate an HttpOnly, Secure, SameSite cookie session. Frontend route guards improve navigation only; backend middleware enforces access.

Event timestamps are stored as UTC instants. Requests must include an ISO 8601 offset (for example, `2027-01-15T18:00:00+05:30`). The interface displays times in India Standard Time. A booking is no longer allowed when `event.dateTime <= now`. Search dates are inclusive; browser calendar dates are translated to IST midnight and 23:59:59.999 before sending UTC instants.

## Quick Start — Windows (One Click)

**Requirements:** Windows 10/11, Node.js 22 or later, and npm 10 or later. Python and administrator privileges are not required.

1. Double-click [`Start-Evently.bat`](Start-Evently.bat) in File Explorer.
2. On first launch, the launcher installs locked dependencies if needed. If `backend/.env` does not exist, it creates local configuration from the tracked example and generates a cryptographically random JWT secret. It asks for an administrator name, email, and password (password input is hidden) only when the database has no administrator. Credentials are saved to the ignored environment file and never printed in launcher logs.
3. It validates configuration, generates Prisma Client, applies pending migrations, and initializes administrator and demonstration data only when missing. It does not reset the database. Existing accounts, bookings, events, seat availability, and administrator password hashes are preserved.
4. It starts the API and frontend, verifies both services, then asks Windows to open the default browser at `http://localhost:5173`.
5. Keep the launcher window open while using Evently. Press **Q** to close that window while leaving services running. Double-click [`Stop-Evently.bat`](Stop-Evently.bat) to stop the tracked Evently process tree; unrelated Node.js applications are left alone.

Subsequent starts reuse dependencies and configuration, apply only pending migrations, and skip seeding when an administrator and all nine demonstration events exist. Runtime logs are in `logs/launcher.log`, `logs/backend.log`, and `logs/frontend.log`; each log is capped and rotates to a `.1` backup. Temporary process metadata is in the ignored `.evently/` directory.

If startup stops, read the failure message and the matching log. Install or update Node.js/npm if requested. For an invalid existing `backend/.env`, correct the named value yourself; the launcher will never replace an existing environment file or regenerate its JWT secret. For a port conflict, stop the application that owns port 4000 or 5173; the launcher never kills an unrelated process. If a service fails its health check, the browser is not opened. See [`docs/WINDOWS_LAUNCHER_QA.md`](docs/WINDOWS_LAUNCHER_QA.md) for verified scenarios and known limits.

## Manual Installation

Prerequisites: Node.js 22+ and npm 10+. Tests prepare their own file-backed SQLite database through the committed Prisma migration; Python is not required.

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

macOS/Linux equivalent:

```bash
cp backend/.env.example backend/.env
# edit the same variables, then:
npm run db:migrate
npm run db:seed
npm run dev
```

Useful commands from the repository root:

```powershell
npm test
npm run test:coverage
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

`npm run db:migrate` creates the SQLite file and applies pending Prisma migrations. The backend test script drops and recreates only `backend/prisma/test.db`, applies the committed migration, and never touches the application database. Playwright requires Chromium (`npx playwright install chromium` once) and organizer credentials through `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD`.

## Environment Configuration

The tracked examples are [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example). Real `.env` files are ignored and must never be committed.

| Variable | Purpose | Required |
| --- | --- | --- |
| `DATABASE_URL` | SQLite file URL, for example `file:./dev.db` | Yes |
| `JWT_SECRET` | JWT signing secret, at least 32 random characters | Yes |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1d` | No |
| `PORT` | Express API port, default `4000` | No |
| `CLIENT_ORIGIN` | Allowed browser origin, default `http://localhost:5173` | No |
| `ADMIN_NAME` | Seed administrator display name | Yes for seeding |
| `ADMIN_EMAIL` | Seed administrator email | Yes for seeding |
| `ADMIN_PASSWORD` | Local administrator password, at least 12 characters | Yes for seeding |
| `VITE_API_URL` | Frontend API base URL, default `http://localhost:4000/api` | No |

## Database Setup

The committed migration is in `backend/prisma/migrations/`. `backend/scripts/prepare-db.mjs` creates the SQLite file at the configured `DATABASE_URL` before Prisma runs. The seed creates an administrator only when none exists, preserves existing administrator credentials, and adds missing demonstration events across Concert, Conference, Sports, Theatre, Festival, Comedy, and Other categories. One upcoming comedy event is sold out. Existing event inventory and prices are left untouched.

The seed refuses to run without environment-provided administrator credentials and never promotes a registered user to administrator.

## Administrator Initialization

For the one-click launcher, administrator details are requested only when the database has no administrator. For manual setup, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env` before running `npm run db:seed`. Never commit that file or reuse a production password.

## API Reference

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

Send protected requests with `Authorization: Bearer <token>`. Prices in request and response JSON are rupees with up to two decimal places; the database stores integer paise. Unknown request properties, including a supplied registration role or booking price, are ignored or rejected and never trusted.

Example requests:

```http
POST /api/auth/register
Content-Type: application/json

{"name":"Asha Rao","email":"asha@example.test","password":"a-long-local-password"}
```

```http
POST /api/events/evt-id/book
Authorization: Bearer <token>
Content-Type: application/json

{"tickets":2}
```

Validation errors use HTTP 400, missing or expired authentication uses 401, role or ownership violations use 403, missing resources use 404, and domain conflicts such as insufficient seats use 409. The 11 assessment-required routes are listed above; the admin roster and health check are additional support routes.

## Business Rules

- Event codes are unique. New bookings require a positive whole-number ticket count, a future event, and sufficient inventory.
- Booking totals use the ticket price at booking time; unit and total prices are stored in integer paise.
- Booking creation and seat decrement happen in a retried transaction. A conditional inventory update prevents concurrent overselling.
- Only the booking owner can cancel, and only before event start. Cancellation and seat restoration commit atomically, once.
- Events with any booking history cannot be deleted, preserving the booking record's reference.
- Calendar filters and displayed event times use IST; API timestamps are UTC instants.
- Event edits set `seatsAvailable` to a new remaining inventory value. Use add-seats for inventory increases.

## Authentication and Security

- bcrypt hashes are stored; API user objects omit hashes.
- Public registration always creates the `USER` role.
- JWTs have an environment-configured secret and expiration.
- Helmet, request-size limits, configured CORS, and login/registration rate limits are enabled.
- Prisma unique constraints protect email addresses and event codes; database checks protect non-negative prices and inventory and positive booking quantities.
- Booking, cancellation, and seat additions use database transactions.
- Booking history is preserved by restricting event deletion after any booking exists.
- No secret or real demonstration password is tracked. Seed credentials must be supplied by the local operator.
- The Windows launcher stores generated credentials only in the ignored `backend/.env`.

## Testing and Test Results

| Check | Result |
| --- | --- |
| Backend tests | **19/19 passed** |
| Frontend tests | **13/13 passed** |
| Total automated tests | **32/32 passed** |
| Playwright journeys | **3/3 passed** in an isolated launcher-started workspace; 1/1 user journey in the candidate workspace |
| Statements coverage | **83.51%** (228/273) |
| Branch coverage | **69.12%** (103/149) |
| Functions coverage | **84.21%** (48/57) |
| Lines coverage | **88.00%** (198/225) |
| ESLint | **Passed** |
| TypeScript type checking | **Passed** |
| Production build | **Passed** |
| Prisma migration and seed | **Passed** |

The aspirational coverage targets of 85% statements, 80% branches, 85% functions, and 90% lines were not all met. The reported numbers are the actual measured values; tests were not padded to reach a target.

The backend suite uses Supertest against the Express app and a separately migrated SQLite test database. It covers authentication, authorization, health, duplicate event codes, combined and case-insensitive search, date and price boundaries, inventory, historical prices, cancellation ownership, and concurrent booking and cancellation. Frontend component tests cover loading, network and server failures, retry, true empty states, IST search and editing, clearing filters, booking totals, and accessible dialogs. Playwright covers registration and login, search and filtering, booking and cancellation, organizer create/edit/add-seats/delete, unauthorized navigation, retry, and desktop and mobile workflows.

See [`test-reports/TEST_REPORT.md`](test-reports/TEST_REPORT.md) for the executed report, [`test-reports/e2e-results.json`](test-reports/e2e-results.json) for Playwright results, and [`test-reports/coverage/`](test-reports/coverage/) for backend coverage output. The Windows launcher has separate native-command and batch-exit-code checks in [`scripts/`](scripts/); live launcher results, limitations, and the manual first-run prompt step are recorded in [`docs/WINDOWS_LAUNCHER_QA.md`](docs/WINDOWS_LAUNCHER_QA.md).

## Test-Driven Development

The repository preserves genuine Red→Green cycles rather than presenting all tests as initially failing:

- `17439bc` added the first red API workflow tests. The initial failure was a module-load failure because the application module did not exist yet; it was not a set of independently failing behavioural assertions.
- `90b25d5` → `b3f7fbe`: the dashboard request-state test failed because a failed request displayed a misleading zero count; the fix separates connectivity and server failures from a genuine empty result, hides the count on failure, and adds Retry.
- `05f3b70` → `90de5cc`: the organizer time-zone test failed because an event time was shown in the browser's local timezone; the fix displays and submits wall time deterministically in IST.
- `c94f992` → `bf06e21`: the launcher batch test failed because a PowerShell exit code was lost across `endlocal`; the fix preserves and returns the native exit code.
- `3c14804` isolated file-backed SQLite test suites so the seed tests and API tests no longer race.

Other tests added after existing passing behaviour are additional coverage, not claimed as Red stages. The project walkthrough explains the defects and verification in more detail.

## Project Structure

```text
backend/     Express API, Prisma schema and migrations, seed, tests
frontend/    React/Vite SPA and client tests
e2e/         Playwright user, organizer, and screenshot journeys
scripts/     Windows launcher supervisor and launcher checks
docs/        Walkthrough, requirement traceability, QA reports, launcher QA
prompts/     Assessment prompts, AI exports, share links, and history inventory
screenshots/ 45 named desktop/mobile captures plus three initial captures
test-reports/ Test report, Playwright JSON, and backend coverage output
.github/     GitHub Actions CI workflow
```

The public repository intentionally excludes the official assessment document, its extracted text, local `.env` files, SQLite databases, generated build output, runtime logs, process metadata, and the Git bundle. Those files remain local-only.

## My AI Usage

I built **Evently** using an AI-assisted workflow. AI handled most of the initial boilerplate, full-stack wiring, test scaffolding, and launcher scripting, while I broke down the requirements, tested the live application, caught edge cases and runtime failures, coordinated handovers between tools, and verified the final deliverables.

### AI Tools Used

| Tool | How I Used It |
| :--- | :--- |
| **ChatGPT** | Analyzed the official Incubyte assessment PDF and submission form requirements, drafted the initial master implementation prompt, audited the first Git bundle and test reports against requirements, helped diagnose the frontend connectivity issue, and prepared the final QA and Windows launcher handover prompts. |
| **OpenAI Codex** | Acted as the primary coding agent: initializing the repository, building the Express 5 / Prisma 6 / SQLite backend and React 19 / Vite 7 / Tailwind CSS 4 frontend, writing automated tests, running Playwright browser journeys, capturing 48 application screenshots, drafting documentation, and building the initial Windows launcher and seed-safety logic before hitting its usage limit. |
| **DeepSeek V4.1 Flash Free (via OpenCode)** | Took over the unfinished Windows launcher work from Codex's uncommitted working tree, verified PowerShell 5.1 native-command error handling, tested live startup/shutdown/duplicate-launch flows, confirmed process-tree cleanup, updated documentation, and regenerated the final Git bundle. |

### My AI-Assisted Development Workflow

1. **Requirements to Prompts (ChatGPT):** I started by sharing the four-page assessment PDF and Google Form questions with ChatGPT to map out all 11 required REST endpoints, business rules, TDD expectations, and submission artifacts into a structured implementation prompt.
2. **Iterative Build & QA (OpenAI Codex):** I used Codex to build the backend, frontend, and test suite, then reviewed the output against the assessment checklist. When I opened `http://localhost:5173/events` and saw `"We could not reach Evently"` alongside `"0 events to explore"`, I used ChatGPT to structure a targeted debugging and QA pass for Codex. That pass uncovered and fixed several real issues, including separating network failures from genuine empty search results, fixing IST-to-UTC timezone drift in the organizer event editor, and ensuring `prisma generate` runs during fresh-clone migrations.
3. **One-Click Windows Launcher & Agent Handover (Codex → OpenCode / DeepSeek):** To make local evaluation effortless on Windows without juggling separate terminal windows, I prompted Codex to create `Start-Evently.bat` and `Stop-Evently.bat` backed by PowerShell process supervisors. When Codex hit its usage cap midway through verifying the launcher, I exported the exact repository state, active issues, and file-scope rules into a continuation prompt and finished verification in OpenCode using DeepSeek V4.1 Flash Free, preserving all uncommitted changes and existing Git history.

### My Contribution vs. AI's Contribution

- **What I directed and handled:** Defining the step-by-step prompts, running the live app in the browser to spot UX and startup issues, catching environment mismatches (such as an existing `backend/.env` without `ADMIN_*` variables when an admin already existed in SQLite), managing the context transfer between Codex and OpenCode, reviewing diffs and reports, and verifying the final Git bundle.
- **What AI generated:** The vast majority of the TypeScript/React source code, Prisma schema and seed modules, automated test suites, Playwright screenshot scripts, PowerShell supervisor scripts, and technical documentation drafts.

### Where AI Helped Most

- **Accelerating full-stack setup:** Standing up Express routes, Zod validation, JWT middleware, Prisma models, and a responsive Tailwind UI happened much faster than coding everything from scratch.
- **Thinking through edge cases:** AI helped surface and test subtle scenarios early, such as concurrent ticket reservations racing for the last seats, duplicate cancellations restoring inventory twice, historical booking prices remaining fixed after admin price edits, and stale PID reuse in Windows process tracking.
- **Improving local developer experience:** Building a one-click `.bat` launcher with health polling and automatic browser launch removed manual multi-terminal setup friction.

### Challenges & Limitations Encountered

- **"Done" did not always mean working:** On more than one occasion, an agent reported a task complete while real user flows still failed. Early builds had frontend-to-backend connectivity issues, displayed a misleading `"0 events"` count when the API was unreachable, and failed on a fresh clone because `npm ci` did not generate Prisma Client before seeding.
- **Windows PowerShell & process-tree quirks:** Under PowerShell 5.1 with `$ErrorActionPreference = 'Stop'`, harmless `stderr` output from `npm` or `prisma` initially triggered terminating errors even on exit code `0`. Service child processes also risked outliving failed parent shells until we combined a Windows Job Object (`JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`) with scoped `taskkill /T` and PID start-tick validation.
- **Agent usage limits:** Hitting Codex's usage cap mid-feature interrupted flow and required writing a precise handover prompt so DeepSeek in OpenCode could resume safely without overwriting existing work or rewriting Git history.

### How I Verified the Generated Work

I did not accept agent summaries without running checks against the real database and browser. Final verification covered:

- **Automated tests:** 32 passing tests in total: 19 backend tests (15 API/integration tests plus 4 administrator/demo seed-safety tests) and 13 frontend component/service tests, along with ESLint, `tsc` type checking, and production builds for both workspaces.
- **Backend coverage:** 83.51% statements, 69.12% branches, 84.21% functions, and 88.00% lines. Where aspirational internal stretch targets (85% / 80% / 85% / 90%) were not all met, I documented the actual numbers rather than padding tests.
- **Browser and visual verification:** 3 Playwright end-to-end journeys and 48 real application screenshots (29 desktop at 1440×900, 16 mobile at 390×844, plus 3 initial captures) covering auth, filters, booking, cancellation, organizer CRUD, error states, and retry flows.
- **Windows launcher and packaging checks:** Executed `Start-Evently.bat` and `Stop-Evently.bat` directly to verify prerequisite checks, duplicate-launch handling, health polling, clean shutdown without touching unrelated Node processes, and `git bundle verify Yash-Pandey.bundle`.
- **Dependency audit transparency:** Documented the 4 high-severity transitive findings in Prisma 6's development CLI (`npm audit`) alongside 0 runtime vulnerabilities (`npm audit --omit=dev`), rather than forcing a breaking Prisma 7 upgrade right before submission.

### Personal Reflection

- **What surprised me most:** How quickly AI could scaffold a working REST API and React interface, contrasted with how much hands-on testing was still required to catch environment-specific issues, like fresh-clone Prisma generation, browser timezone shifts, and Windows PowerShell `stderr` behavior.
- **What I found difficult:** Debugging Windows process trees and coordinating a clean mid-task handover between two coding agents without losing uncommitted work or cluttering the Git history.
- **What I learned:** I gained a much stronger practical understanding of atomic database transactions with conditional updates to prevent overselling, handling IST/UTC date boundaries cleanly, isolating SQLite test databases, and scoping Windows process management so shutdown scripts never terminate unrelated processes.
- **What I would do differently:** Next time, I would break prompts into smaller, single-feature slices so every diff is easier to audit line-by-line, enforce strict Red-Green-Refactor cycles from the very first endpoint rather than mainly during later bug fixes, and test fresh-clone and Windows startup flows earlier in the timeline.
- **What I can explain independently:** While AI wrote most of the code, I have reviewed the core architecture and can walk through the JWT/role authorization flow, the transactional booking and cancellation logic in `backend/src/routes/bookings.ts`, the IST date filtering, the frontend error/retry state handling, and how the Windows launcher supervises and cleans up its own process tree.

### AI Transparency

- AI-assisted commits in the repository include `Co-authored-by` trailers crediting the tools involved (`OpenAI Codex`, `ChatGPT`, and `DeepSeek` / `OpenCode`).
- Full prompts and available native conversation exports are preserved in the [`prompts/`](prompts/) directory and indexed in [`prompts/README.md`](prompts/README.md), with only local credentials, personal information, and personal file paths redacted.
- Conversation references are listed in [`prompts/conversation-share-links.md`](prompts/conversation-share-links.md): the ChatGPT share link, the Codex share link, and the DeepSeek/OpenCode session reference.

## Known Limitations

- No payment provider, email delivery, or seat map is included; bookings confirm directly as the assessment describes.
- Mobile flows were verified in browser viewports, not on a physical device.
- `npm audit` reports four high findings in Prisma 6's development CLI chain; `npm audit --omit=dev` reports zero. Fixing the CLI findings requires a Prisma 7 breaking upgrade.
- The one-click launcher's hidden first-administrator password prompt needs a real Windows console; headless automation verified the generated environment and seed path but could not enter the password. A launcher window must stay open while Evently runs, and console screenshots were not captured.
- SQLite is appropriate for this local kata; a production multi-instance deployment would need a shared transactional database.
- The official assessment PDF and its extracted text are intentionally excluded from the public repository because the assessment document is not redistributed. They remain available to the candidate locally.
- CI results are reported only after the GitHub Actions workflow actually runs; a pending workflow is not described as passing.

## Additional Documentation

- [Project walkthrough](docs/PROJECT_WALKTHROUGH.md) — architecture, request flow, booking transaction, and interview discussion points.
- [Requirement traceability](docs/REQUIREMENT_TRACEABILITY.md) — official requirements mapped to source files and evidence.
- [Final QA report](docs/FINAL_QA_REPORT.md) — verification results, defects, and limitations.
- [Windows launcher QA](docs/WINDOWS_LAUNCHER_QA.md) — live launcher scenarios and manual steps.
- [Submission checklist](docs/SUBMISSION_CHECKLIST.md) — completed and remaining candidate actions.
- [Test report](test-reports/TEST_REPORT.md) — executed regression, coverage, browser, and launcher results.
- [Screenshot gallery](screenshots/README.md) — all 48 captures.
- [AI history inventory](prompts/README.md) — tool-by-tool export status and redactions.
- [AI conversation share links](prompts/conversation-share-links.md) — ChatGPT, Codex, and OpenCode references.

## License and Usage

This repository was created for the Incubyte Software Craftsperson Apprenticeship assessment and is provided for evaluation. It is not published under an open-source license. Third-party dependencies retain their own licenses.
