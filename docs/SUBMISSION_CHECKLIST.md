# Incubyte submission checklist

The local project is technically verified and packaged. The one-click Windows launcher is implemented and live-verified; see [`WINDOWS_LAUNCHER_QA.md`](WINDOWS_LAUNCHER_QA.md). The external assessment is not submitted. Candidate-owned personal information and history still need to be supplied.

## Form and upload

- [ ] Enter full name, contact email, phone number, degree and CGPI, and postgraduate CGPI if applicable.
- [ ] Add GitHub profile URL.
- [ ] Upload the **final** `Yash-Pandey.bundle` or use a public repository link. The currently generated bundle is provisional until the missing ChatGPT history, the OpenCode/DeepSeek session export, and the personal AI reflection are committed and the bundle is regenerated.
- [ ] Attach the resume.
- [ ] Add a demo link only if one is actually deployed and verified. No live deployment is claimed.
- [ ] Review the final uploaded artifact and submit the Google Form before the official deadline: December 13, 2026, 10:00 PM IST.

## Discussion preparation

These are technical discussion points, not candidate-authored claims. Personal answers should match the candidate's actual work and experience.

### Question 1: code you are proud of

A useful code path to study is the booking transaction in `backend/src/routes/bookings.ts`. It reads the event, rejects past or insufficient-inventory requests, calculates the total using integer paise, conditionally decrements inventory, and creates the booking in one transaction. The concurrency test races two four-ticket requests against five seats and checks that exactly one succeeds and one seat remains. The code was AI-assisted; do not claim independent authorship. Only describe it as work you wrote if that is accurate. Improvements to discuss include idempotency keys, a shared production database, and transaction observability.

### Question 2: failure for 1 in 20 production users without errors

- Establish the impact, affected accounts, timing, browser/device, geography, network, and release/flag state.
- Compare affected and unaffected request traces; inspect client console and server logs with correlation IDs while redacting tokens and personal data.
- Add the missing observability first if requests cannot be correlated. Check status codes, latency, retries, network/CORS, storage, and user-specific data.
- Form one testable hypothesis at a time, reproduce with a small environment matrix, then add a regression test and a safe monitored fix.

### Question 3: unfamiliar framework and a three-day deadline

- Clarify acceptance criteria and the delivery boundary; list risky unknowns and dependencies.
- Read the official quick-start/docs, then timebox a small end-to-end proof of concept around the riskiest integration.
- Add a thin test around that path, ask for early feedback, and plan the remaining two days in small slices with validation and contingency time.

## Candidate-only actions

- [ ] Add the complete ChatGPT conversation to `prompts/` and update [`prompts/README.md`](../prompts/README.md).
- [ ] Export the complete OpenCode/DeepSeek V4.1 Flash Free session used for the launcher continuation and update [`prompts/README.md`](../prompts/README.md).
- [ ] Complete the hidden first-administrator prompt once on a real Windows console, if a fresh database is used, and confirm the organizer login works.
- [ ] Write the personal AI reflection in README's “My AI Usage” section.
- [ ] Personally review the application and ensure you can explain the five files in [`docs/PROJECT_WALKTHROUGH.md`](PROJECT_WALKTHROUGH.md).
- [ ] If you add history/reflection, commit it with the required AI co-author trailer, regenerate the bundle, run `git bundle verify`, and upload that new bundle.
- [ ] Supply personal CGPI/contact/GitHub/resume details and submit the form. These are intentionally not guessed or filled in here.
