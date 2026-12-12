# Windows launcher QA

**Verification date:** 12 December 2026 (local Windows machine; commands executed through `cmd.exe` and Windows PowerShell 5.1). This report covers the one-click launcher only. The application baseline verification is in [`FINAL_QA_REPORT.md`](FINAL_QA_REPORT.md) and [`../test-reports/TEST_REPORT.md`](../test-reports/TEST_REPORT.md).

## Outcome

The one-click launcher is implemented and was exercised against the candidate's existing workspace and against an isolated fresh workspace whose path contains spaces. Both service readiness checks passed, the default browser was asked to open `http://localhost:5173`, duplicate launches were rejected, partial startup failures were cleaned up, and shutdown/repeated shutdown/restart behaved correctly.

One step could not be driven headlessly: entering the first administrator's password through the hidden secure prompt. The secure prompt uses `Read-Host -AsSecureString`, which requires a real console. The non-interactive guard and the surrounding environment/seed path were verified, and completing the prompt by hand remains a manual acceptance step.

## Architecture

```text
Start-Evently.bat / Stop-Evently.bat
  -> powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Evently-Launcher.ps1
       -> prerequisite, dependency, environment, migration and seed checks
       -> scripts/Evently-Services.ps1 (hidden supervisor)
            -> cmd.exe /d /s /c "npm run dev"
                 -> concurrently -> npm --workspace backend run dev  (tsx watch, port 4000)
                                -> npm --workspace frontend run dev (Vite, port 5173)
```

- `Start-Evently.bat` and `Stop-Evently.bat` change to `%~dp0`, so they work from File Explorer, another working directory, another drive, or a path containing spaces.
- The launcher uses `-ExecutionPolicy Bypass` only for its own PowerShell process. It does not change the machine or user execution policy and does not require administrator rights.
- The supervisor is a hidden PowerShell process. It owns the `npm run dev` process, captures stdout/stderr into `logs/backend.log` and `logs/frontend.log`, and records `ManagerPid`, `RootPid`, process start ticks, script paths, and the project root in `.evently/process.json`.
- A Windows job object with `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` is assigned to the service root. If the supervisor dies unexpectedly, the service tree is closed with it. If the job object cannot be created, the launcher falls back to the tracked process tree.
- A per-project named mutex (`Local\EventlyLauncher-<sha256 of project path>`) serializes start and stop operations.
- `logs/` and `.evently/` are Git-ignored. Logs rotate to a `.1` backup at 4 MB.

## Launcher files

| File | Purpose |
| --- | --- |
| `Start-Evently.bat` | Double-click entry point; returns PowerShell's exit code to CMD and pauses on failure |
| `Stop-Evently.bat` | Double-click shutdown entry point; pauses before closing and returns the shutdown result |
| `scripts/Evently-Launcher.ps1` | Checks, environment, migration/seed, readiness, ownership, conflict handling, browser opening, shutdown |
| `scripts/Evently-Services.ps1` | Hidden supervisor, job object, log capture, scoped stop-file handling |
| `scripts/test-launcher-native.ps1` | Verifies native stderr/exit-code handling |
| `scripts/test-launcher-batch.ps1` | Verifies batch exit codes, conflict reporting, and listener preservation |
| `backend/scripts/check-seed.mjs` | Reports `SEED_ADMIN_REQUIRED`, `SEED_EVENTS_REQUIRED`, or `SEED_READY` without changing data |
| `backend/src/seed/catalogue.ts` | Testable administrator and demonstration-data seeding |
| `backend/tests/seed.test.ts` | Seed safety regression tests |

## Prerequisites and dependencies

- Node.js 22+ and npm 10+ are required. Python is **not** required; the previous Python-based database preparation was removed and `prepare-db.mjs` now uses Node.
- Missing or invalid dependencies are installed once with `npm ci`. Readiness is inferred from `node_modules/.package-lock.json`, a newer `package-lock.json`, and `npm ls --workspaces --depth=0`. A failed `npm ci` never writes a success marker.
- Native commands run with a locally scoped `$ErrorActionPreference = 'Continue'` so Windows PowerShell does not turn successful stderr into a terminating error. The real `$LASTEXITCODE` decides success or failure. `scripts/test-launcher-native.ps1` proves both cases.

## Environment and database

- If `backend/.env` exists it is preserved byte-for-byte; the JWT secret is never regenerated and credentials are never printed.
- If `backend/.env` is missing, it is generated from `backend/.env.example` with a 48-byte cryptographic JWT secret (64 URL-safe characters), `DATABASE_URL="file:./dev.db"`, `PORT="4000"`, and `CLIENT_ORIGIN="http://localhost:5173"`.
- Existing values are validated (JWT length/placeholder, file-backed SQLite URL, port 4000, frontend origin, admin fields). Invalid values produce an actionable error; the file is not overwritten.
- `npm run db:migrate` runs `prepare-db.mjs`, `prisma generate`, and `prisma migrate deploy`. No reset is ever executed.
- `npm run db:check-seed` reports whether an administrator and all nine demonstration events exist. `npm run db:seed` runs only when the status is not `SEED_READY`.
- The seed creates an administrator only when none exists, preserves an existing administrator and password hash, refuses to promote an existing ordinary user with the configured email, and upserts missing demonstration events without changing existing prices, inventory, or bookings.

## Readiness, ownership, and conflicts

- Backend readiness: `GET http://localhost:4000/api/health` must return HTTP 2xx JSON with `success: true` and `data.status: "ok"`.
- Frontend readiness: `GET http://localhost:5173/` must return HTTP 2xx HTML whose `<title>` starts with `Evently`.
- Bounded polling runs for up to 90 seconds with progress messages. The browser is opened only after both checks pass.
- Listener ownership uses `Get-NetTCPConnection` (with a `netstat` fallback), the manager/root process tree, process start ticks, the recorded script path, and the command-line project-root marker. A PID alone is never treated as proof of ownership.
- An unrelated listener is reported and left running. Vite uses `strictPort: true`, so it cannot silently move to another port.
- If both Evently services already respond, no duplicate is started. If a tracked partial startup is detected, the launcher waits briefly, then stops only the verified tree and restarts. If untracked listeners remain, they are reported and preserved.

## Shutdown

- `Stop-Evently.bat` validates the recorded process start time and command line before doing anything.
- A stop request is written to `.evently/stop.request`; the supervisor terminates its verified child tree and exits. After a 12-second grace period the launcher uses scoped `taskkill /T` and finally a descendant-only `Stop-ProcessTree`.
- Stale metadata is removed without stopping anything. If a port is still occupied by an unverifiable process, it is reported for manual inspection.
- Repeated shutdown reports that Evently is not running. The database is never modified.

## Actual test results

Environment: Windows 11, Windows PowerShell 5.1.26100.9818, Node.js v22.20.0, npm 10.9.3.

| Scenario | Status | Evidence |
| --- | --- | --- |
| Existing workspace startup | **PASS** | `Start-Evently.bat` completed all six steps; `/api/health` returned `{"success":true,"data":{"status":"ok"}}`; `/` returned HTTP 200 |
| Backend readiness | **PASS** | Health JSON matched `success: true`, `status: ok` |
| Frontend readiness | **PASS** | Vite served the Evently title and listener belonged to the launched tree |
| Browser opening action | **PASS (command executed)** | Launcher logged that the default browser was asked to open `http://localhost:5173`; the visible browser window itself was not observed by the agent (**NOT VERIFIED** visually) |
| Duplicate launch | **PASS** | Second launch reported the existing services and kept the same listener PIDs; no duplicate processes were created |
| Normal shutdown | **PASS** | Owned services stopped; ports 4000 and 5173 became clear; metadata removed |
| Repeated shutdown | **PASS** | Reported "Evently is not running"; no processes were changed |
| Restart after shutdown | **PASS** | Launcher reached ready state again and re-verified both services |
| Database persistence | **PASS** | Existing users, administrator, nine events, and zero bookings were unchanged across stop/start; no reseed occurred |
| Existing administrator reuse | **PASS** | `SEED_READY` was reported; no administrator prompts appeared; the existing hash was not rewritten |
| Fresh workspace (no `node_modules`, no `backend/.env`, no database) in a path containing spaces | **PASS** | `npm ci` ran, `.env` was generated with a 64-character JWT, migration generated Prisma Client, the administrator and nine events were seeded, both services became ready |
| Fresh workspace second launch | **PASS** | Dependencies reused, `SEED_READY`, no prompt, services ready |
| Interactive first-run administrator prompt | **NOT VERIFIED / MANUAL ACTION REQUIRED** | Secure password entry needs a real console; headless stdin cannot drive it. The generated `.env`, validation, and the same seed path were verified. A null-input guard now produces an actionable message instead of a PowerShell method error |
| Seed: preserve existing administrator | **PASS** | `backend/tests/seed.test.ts` (19/19 backend tests overall) |
| Seed: never promote an ordinary user | **PASS** | Regression test rejects the conflict and leaves the user's role/hash unchanged |
| Seed: preserve inventory/prices/bookings | **PASS** | Regression test deletes a demo event, changes a price and seat count, adds a booking, reseeds, and verifies all values are preserved |
| Port conflict (unrelated listener) | **PASS** | A test HTTP listener on the port was reported; Start-Evently returned exit code 1; the listener remained alive |
| Partial startup failure | **PASS** | A controlled frontend startup failure produced no ready message; owned backend/frontend listeners were gone, no orphan node processes remained, metadata was removed, logs were preserved |
| Recovery after partial failure | **PASS** | The next launch reached ready state normally |
| Stale process metadata (shutdown) | **PASS** | Metadata with dead PIDs was cleared; no unrelated process was stopped |
| Stale process metadata (startup) | **PASS** | Stale metadata was replaced and the workspace started normally |
| Native stderr without failure | **PASS** | `scripts/test-launcher-native.ps1`: stdout and stderr captured, exit 0 preserved |
| Native nonzero exit code | **PASS** | `scripts/test-launcher-native.ps1`: exit 7 preserved |
| Browser journeys against launcher-started fresh workspace | **PASS** | Playwright 3/3: user discovery/booking/cancellation, organizer create/edit/add-seats/delete, screenshot gallery |
| Browser user journey against the candidate's workspace | **PASS** | Playwright 1/1: registration, real events, search, booking, history, cancellation |
| Terminal screenshots of the launcher | **NOT CAPTURED** | The agent cannot capture the Windows console. Console output is preserved in `logs/launcher.log` and quoted above |
| Final bundle containing the launcher | **PASS after packaging** | See the final handover report; `git bundle verify` and an isolated clone were checked after the final commit |

## Defects found and fixed during continuation

1. **Batch exit code was lost.** `endlocal` reset the PowerShell exit code, so a failed launch returned 0 to CMD. Fixed in both batch files with `exit /b`. Regression test: `scripts/test-launcher-batch.ps1` (observed failing before the fix).
2. **Seed tests raced the shared SQLite test database.** Vitest ran `app.test.ts` and `seed.test.ts` in parallel; the seed reset could remove an event while an event-search assertion ran. Fixed with `fileParallelism: false`; the combined suite now passes 19/19 backend tests.
3. **A null `Read-Host` result produced a cryptic PowerShell error.** The first-run prompt now treats null as empty and explains how to run the launcher in a console or provide `ADMIN_*` values.
4. **Stale metadata shutdown did not mention occupied ports.** Shutdown now reports unverifiable listeners while still leaving them untouched.

## Known limitations

- PowerShell 5.1 is the tested runtime; PowerShell 7 was not required or tested.
- The launcher is a local development launcher. It does not install Node.js, deploy the app, or provide a production supervisor.
- The hidden secure prompt must be completed by a human on a real console. This is the only first-run step not automated by the agent.
- The default browser command was executed, but the agent cannot see the physical browser window.
- `npm audit` still reports four high findings in Prisma 6's development CLI chain; `npm audit --omit=dev` reports zero. The breaking Prisma 7 upgrade was intentionally not applied.
- Two Evently clones cannot run at the same time on the same machine; the second launcher detects the first instance's services on ports 4000/5173 and treats them as already running rather than starting a second copy.
