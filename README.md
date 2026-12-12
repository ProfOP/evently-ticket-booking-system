# Event Ticket Booking System

**Evently** is an original full-stack event discovery and ticket booking system built for the Incubyte Software Craftsperson Apprenticeship assessment, “TDD Kata: Event Ticket Booking System.” The official assessment PDF is included at the repository root.

## Quick Start — Windows (One Click)

**Requirements:** Windows 10/11, Node.js 22 or later, and npm 10 or later. Python and administrator privileges are not required.

1. Double-click [`Start-Evently.bat`](Start-Evently.bat) in File Explorer.
2. On first launch, the launcher installs locked dependencies if needed. If `backend/.env` does not exist, it creates local configuration from the tracked example and generates a cryptographically random JWT secret. It asks for an administrator name, email, and password (password input is hidden) only when the database has no administrator; credentials are saved to the ignored environment file and never printed in launcher logs. Keep newly chosen local administrator credentials somewhere safe for organizer sign-in.
3. It validates configuration, generates Prisma Client, applies pending migrations, and initializes administrator/demo data only when missing. It does not reset the database. Existing accounts, bookings, events, seat availability, and administrator password hashes are preserved. It starts the API and frontend, verifies both services, then asks Windows to open the default browser at `http://localhost:5173`.
4. Keep the launcher window open while using Evently. Press **Q** to close that window while leaving services running. Double-click [`Stop-Evently.bat`](Stop-Evently.bat) to stop the tracked Evently process tree; other Node.js applications are left alone.

Subsequent starts reuse dependencies and configuration, apply only pending migrations, and skip seeding when an administrator and all nine demo events exist. Runtime logs are in `logs/launcher.log`, `logs/backend.log`, and `logs/frontend.log`; each log is capped and rotates to a `.1` backup. Temporary process metadata is in the ignored `.evently/` directory.

If startup stops, read the failure message and the matching log. Install or update Node.js/npm if requested. For an invalid existing `backend/.env`, correct the named value yourself; the launcher will never replace an existing environment file or regenerate its JWT secret. For a port conflict, stop the application that owns port 4000 or 5173; the launcher never kills an unrelated process. If a service fails its health check, the browser is not opened. See [`docs/WINDOWS_LAUNCHER_QA.md`](docs/WINDOWS_LAUNCHER_QA.md) for verified scenarios and known limits.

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

Event timestamps are stored as UTC instants. Requests must include an ISO 8601 offset (for example, `2027-01-15T18:00:00+05:30`). The interface displays times in India Standard Time. A booking is no longer allowed when `event.dateTime <= now`. Search dates are inclusive; browser calendar dates are translated to IST midnight and 23:59:59.999 before sending UTC instants.

Event edits set `seatsAvailable` to a new *remaining* inventory value. Use the add-seats operation for inventory increases. Event deletion is rejected when any confirmed or cancelled booking references the event, so history remains intact.

## Project structure

```text
backend/     Express API, Prisma schema and migrations, seed, tests
frontend/    React/Vite SPA and client tests
docs/        Walkthrough, requirement traceability, QA report, and submission checklist
prompts/     Assessment prompts, native Codex export, and history inventory
screenshots/ 45 reproducible desktop/mobile captures plus three initial captures
test-reports/ Test and coverage output
.github/     CI workflow
```

```mermaid
flowchart LR
  Browser[React SPA<br/>Vite + Tailwind] -->|Bearer JWT / JSON| API[Express API]
  API --> Auth[JWT and role middleware]
  API --> Prisma[Prisma transactions]
  Prisma --> DB[(Persistent SQLite file)]
  API -->|Validated responses| Browser
```

## Local setup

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

macOS/Linux equivalent: `cp backend/.env.example backend/.env`, edit the same variables, then run the same migration, seed, and startup commands.

Useful commands from the repository root:

```powershell
npm test
npm run test:coverage
npm run typecheck
npm run lint
npm run build
```

`npm run db:migrate` creates the SQLite file and applies pending Prisma migrations. The backend test script drops and recreates only `backend/prisma/test.db`, applies the committed migration, and never touches the application database.

## Administrator seed

The seed refuses to run without environment-provided admin credentials and never promotes a registered user. It creates an administrator only when none exists, preserves existing administrator credentials, and creates missing demonstration events across Concert, Conference, Sports, Theatre, Festival, Comedy, and Other categories. One upcoming comedy event is sold out. Existing event inventory and prices are left untouched.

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

Example requests:

```json
POST /api/auth/register
{"name":"Asha Rao","email":"asha@example.test","password":"a-long-local-password"}

POST /api/events/evt-id/book
Authorization: Bearer <token>
{"tickets":2}
```

Validation errors use HTTP 400, missing or expired authentication uses 401, role/ownership violations use 403, missing resources use 404, and domain conflicts such as insufficient seats use 409. The 11 assessment-required routes are listed above; health and the admin roster are additional support routes.

## Business rules

- Event codes are unique. New bookings require a positive whole-number ticket count, a future event, and sufficient inventory.
- Booking totals use the ticket price at booking time; unit and total prices are stored in integer paise.
- Booking creation and seat decrement happen in a retried transaction. A conditional inventory update prevents concurrent overselling.
- Only the booking owner can cancel, and only before event start. Cancellation and seat restoration commit atomically, once.
- Events with any booking history cannot be deleted, preserving the booking record's reference.
- Calendar filters and displayed event times use IST; API timestamps are UTC instants.

## Tests and reports

The backend suite uses Supertest against the Express app and a separately migrated SQLite test database. It covers authentication, authorization, health, duplicate event codes, combined/case-insensitive search and date/price boundaries, inventory, historical prices, cancellation ownership, and concurrent booking/cancellation. Frontend component tests cover loading, network/server failures, retry, true empty states, IST search and editing, clearing filters, booking totals, and accessible dialogs.

The `test-reports/` folder contains the executed report, backend coverage output, and Playwright JSON results. Playwright covers registration/login, search/filter, booking/cancellation, organizer create/edit/add-seats/delete, unauthorized navigation, retry, and desktop/mobile workflows. It also captures the screenshot gallery. Run `npx playwright install chromium` once if Chromium is missing; set `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` for organizer tests. The Windows launcher has separate native-command and batch-exit-code checks in `scripts/`; live launcher results, limitations, and the manual first-run prompt step are recorded in [`docs/WINDOWS_LAUNCHER_QA.md`](docs/WINDOWS_LAUNCHER_QA.md).

## Screenshots

The curated screenshots below are captures of the running, seeded application. See [screenshots/README.md](screenshots/README.md) for the 48-image index and descriptions.

### Event discovery

![Evently discovery with the seeded event list](screenshots/desktop/04-event-dashboard-full-page.png)

![Event search results](screenshots/desktop/05-event-search-results-desktop.png)

![Evently discovery at mobile size](screenshots/mobile/33-event-dashboard-full-page-mobile.png)

### Booking and organizer workflows

![Multiple ticket booking dialog](screenshots/desktop/11-booking-multiple-tickets-desktop.png)

![Cancelled booking in history](screenshots/desktop/16-cancelled-booking-desktop.png)

![Organizer dashboard and event roster](screenshots/desktop/18-admin-dashboard-desktop.png)

![Organizer event creation form](screenshots/desktop/20-admin-create-event-desktop.png)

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

**ChatGPT** was used to interpret the assessment and submission form, prepare the initial implementation prompt, review the prior handover, investigate the connectivity issue, prepare the final engineering/QA prompt, and prepare the continuation prompt for the final agent. **OpenAI Codex** was used in this workspace for repository setup, design, implementation, tests, debugging, browser runs, screenshots, documentation, and the initial Windows launcher work; its native thread export is in `prompts/openai-codex-conversation.json`, with the local demo administrator password redacted. **DeepSeek V4.1 Flash Free** (running in OpenCode) was used for the final continuation: inspecting the inherited working tree, completing the one-click Windows launcher, fixing batch exit-code propagation and test isolation, hardening first-run prompts, executing the live launcher and browser checks, updating documentation and QA evidence, and packaging the repository. AI-assisted commits include co-author trailers.

The full ChatGPT conversation is not available in this workspace and must be added by the candidate. The DeepSeek/OpenCode session used for this continuation also still needs an exported copy in `prompts/`; see [prompts/README.md](prompts/README.md). The candidate must write a personal reflection covering what AI helped with, how output was verified, limitations, what was learned, and what they would improve. Do not present AI-generated code as independently authored work.

## Known limitations

- No payment provider, email delivery, or seat map is included; bookings confirm directly as the assessment describes.
- Mobile flows were verified in browser viewports, not on a physical device.
- `npm audit` reports four high findings in Prisma 6's development CLI chain; `npm audit --omit=dev` reports zero. Fixing the CLI findings requires a Prisma 7 breaking upgrade.
- The one-click launcher's hidden first-administrator password prompt needs a real Windows console; headless automation verified the generated environment and seed path but could not enter the password. A launcher window must stay open while Evently runs, and console screenshots were not captured.
- ChatGPT history, personal AI reflection, publication or bundle upload, profile details, resume upload, and form submission remain candidate actions.
- SQLite is appropriate for this local kata; a production multi-instance deployment would need a shared transactional database.

## Submission

The repository is packaged as `Yash-Pandey.bundle` in the workspace root and was verified with `git bundle verify`. It is **provisional** until the candidate adds the missing ChatGPT history, the OpenCode/DeepSeek session export, and the personal reflection, commits them, regenerates the bundle, and verifies it. Then upload the updated bundle through the assessment form, or publish the repository and share its public link. See [`docs/SUBMISSION_CHECKLIST.md`](docs/SUBMISSION_CHECKLIST.md) for the checklist and question discussion points:

```powershell
git bundle create Yash-Pandey.bundle --all
git bundle verify Yash-Pandey.bundle
```

Do not add the bundle to Git. The candidate must verify the final public link or upload, include complete AI chat history, complete the AI reflection, and submit the form before the stated assessment deadline.
