# Team capacity proposal

A single screen where a Customer Support manager plans how to use team hours that a forecast says could be freed up, then saves the plan as a draft for their own manager to review. Saving does not approve anything.

Built for a product-engineer take-home exercise (the "brief"). All data is fictional; see `data/team-capacity-sample.json`.

## Background

- **The team** has three Support Specialists and one Team Lead, 40 hours a week each: **160 team hours a week**, split across five tasks. Triage incoming requests (72), Resolve complex exceptions (36), Maintain the knowledge base (12), Coach the team (24), Review quality and escalations (16). These numbers are the **baseline**: the manager's own planning input, not measured data.
- **The forecast** is an internal planning estimate that AI-assisted triage could cut triage from 72 to 48 hours a week. That would **release** 24 hours a week. No pilot has tested it.
- **The manager** decides how much to cut triage, how many of the released hours to move to exceptions work and to knowledge-base work, and how many to leave unallocated. The plan must account for every hour: proposed task hours plus unallocated hours must add up to 160 (the brief calls this **reconciling**).
- **Skill context:** the data notes that knowledge-base work may need stronger writing skills, and that nobody knows how many people on the team have them. The screen shows this next to that task.

![The brief's first example, saved: triage cut from 72 to 48 hours a week, 16 of the 24 released hours to exceptions and 4 to knowledge-base work](docs/evidence/02-24h-example-saved.png)

## Prerequisites

- Node.js 24 or later. The server runs TypeScript directly and uses the built-in `node:sqlite`.
- npm

## Run

```sh
npm install      # install dependencies
npm run dev      # API on http://localhost:3001, app on http://localhost:5173
npm test         # all tests: rules, HTTP API, screen
npm run typecheck
```

On first start the server creates `data/app.db` and seeds the reference data (team, baseline, forecast, skill context, users) from the sample JSON. Later starts add any missing reference rows and never change existing ones. Delete `data/app.db` to start fresh. Set `DB_PATH` or `PORT` to override the defaults.

The seeded users (Sam Okafor, Priya Nair, Jordan Lee) are fictional; the sample data names no people. The logged-in user is hard-coded to Sam Okafor. There is no authentication.

## Reproducing a failed save

1. **Server error (500).** Start the app with saves switched off:

   ```sh
   SIMULATE_SAVE_FAILURE=1 npm run dev
   ```

   Every `PUT /api/proposal` returns 500. Reads still work. Only whoever starts the server can turn this on. No request can.

2. **Network error.** Open the app, then press Ctrl-C in the terminal running `npm run dev`. That stops the API and the web server, but the open tab keeps working. Press Save and the request can't connect. Run `npm run dev` again and press Save to retry.

   Stopping only the API does not give a network error, because the web server's `/api` proxy answers with a 500 instead.

In both cases the screen shows "Not saved. Your changes are still here. Try again.", keeps every edit, leaves the last-saved time as it was, and Save stays available. With unsaved changes, closing or refreshing the tab triggers the browser's leave-page warning.

## What the screen does

From top to bottom:

1. **Forecast opportunity.** Read-only. Where the forecast comes from, that it has not been piloted or measured, and what the manager can do with the released hours.
2. **Proposal table.** All five tasks with baseline, change and proposed hours. The manager edits the Change column. Triage takes a cut, shown as a negative number from 0 to −72 and starting at the forecast's −24. Exceptions and knowledge-base work take added hours.
3. **Totals check.** Released, allocated and unallocated hours, and whether the totals reconcile. When allocations exceed released hours it shows the overage and the fields turn red. Nothing is adjusted for the manager.
4. **Assumptions.** The baseline and forecast with their source, date and verification status, and the knowledge-base skill gap.
5. **Decision record.** Accountable owner (chosen from a list), rationale, author, status ("Draft, not approved"), last-saved time and Save.

Every number, name, date and status on the screen comes from the sample data. In the forecast and assumptions panels, those values have a grey background, so they stand apart from the fixed wording around them.

## Architecture

| Path | What it holds |
| --- | --- |
| `src/shared/rules.ts` | Proposal rules. The only place the calculation and validation rules live. Used by the screen and the server. |
| `src/shared/context.ts` | Shapes of the reference data and the proposal. |
| `src/server/db.ts` | SQLite schema, reference seed, reference reads. |
| `src/server/proposals.ts` | Proposal store (one draft). |
| `src/server/app.ts` | HTTP API (Express). |
| `src/web/App.tsx` | The proposal screen (React and Mantine). |

**Rules module.** `evaluateProposal(decisions, reference)` takes the manager's decisions and returns released, allocated and unallocated hours, proposed totals for every task, the reconciliation, a valid flag and field errors. It never changes its input. The screen calls it on every keystroke and the server calls it on every save, so the two cannot disagree.

**Data model.** Data the app owns (the proposal) has strict columns. Data it only reads, which in a real product would come from other systems, is stored as JSON.

- `reference(kind, id, data JSON)` holds data the app only reads: `team`, `baseline`, `forecast`, `skill`, `user`. It is written once by the seed and only read afterwards.
- `proposals` is a `STRICT` table (SQLite rejects values of the wrong type) with real columns and `CHECK` constraints: whole hours of 0 or more, status `draft`, a non-empty rationale within 500 characters, and one proposal per forecast. It stores the decisions, the author, and a copy of the forecast's source and date at save time.

**API.**

- `GET /api/context` returns the team, baseline, forecast, skills, users and current user.
- `GET /api/proposal` returns the draft, or 404 before the first save.
- `PUT /api/proposal` takes the decisions only (`baseline_id`, `forecast_id`, `triage_hours`, `allocations`, `owner_user_id`, `rationale`). The server runs the rules and sets the author, status, forecast copy and save time; anything else in the body is ignored. It returns 200 with the draft, 422 with `{errors: [{field, message}]}` and nothing stored, or 500.

## Tests

81 tests in three files, all run by `npm test`. Several use the brief's two examples:

- **The 24-hour example:** triage cut from 72 to 48 hours a week releases 24 hours. 16 go to exceptions and 4 to knowledge-base work, leaving 4 unallocated. Task totals are 156, and 156 + 4 = 160.
- **The 12-hour case:** with the same allocations, triage cut only to 60 releases 12 hours. The 20 allocated hours are 8 too many, so the proposal is invalid.

1. **Rules** (`src/shared/rules.test.ts`). Pure function tests: the brief's 24-hour example; the 12-hour case; a check of every whole-hour proposal (73 × 73 × 73, about 389,000 cases) that a proposal is valid exactly when allocations fit, always reconciles to 160 when valid, and never changes its input; and a table of bad values (`NaN`, `Infinity`, `1e309`, `-1`, `1.5`, `"12"`, `null`, out of range, unknown task, unknown owner, bad rationale).
2. **HTTP API** (`src/server/app.test.ts`). The real Express app on in-memory SQLite, called with `fetch`: save and reopen, restart against a file database, baseline unchanged after a save, client-set fields ignored, a 422 table with nothing stored, and the simulated 500.
3. **Screen** (`src/web/App.test.tsx`). The whole app in jsdom with React Testing Library. `fetch` is routed to the real API on an in-memory database. Tests use roles and visible text: the 24-hour and 12-hour cases, save and reopen, both failure modes, the leave-page warning, and the forecast and assumptions copy.

## Evidence

Screenshots and transcripts are in [`docs/evidence/`](docs/evidence/), captured from a fresh database:

| Brief asks for | Evidence |
| --- | --- |
| The 24-hour example | [02-24h-example-saved.png](docs/evidence/02-24h-example-saved.png): 24 released, 20 allocated, 4 unallocated, totals reconcile |
| The invalid 12-hour case | [04-12h-invalid-save-blocked.png](docs/evidence/04-12h-invalid-save-blocked.png): values kept, over by 8, fields highlighted, save refused |
| Save and reopen | [03-reopened-after-refresh.png](docs/evidence/03-reopened-after-refresh.png), [api-transcript.txt](docs/evidence/api-transcript.txt) |
| App restart keeps the draft | [05-after-app-restart.png](docs/evidence/05-after-app-restart.png), [api-transcript.txt](docs/evidence/api-transcript.txt) (same id and save time) |
| Unchanged baseline | [api-transcript.txt](docs/evidence/api-transcript.txt) (baseline before and after saving) and the API test |
| Failed save, server error | [06-failed-save-server-error.png](docs/evidence/06-failed-save-server-error.png), [api-transcript.txt](docs/evidence/api-transcript.txt) (HTTP 500) |
| Failed save, network error | [07-failed-save-network-error.png](docs/evidence/07-failed-save-network-error.png) |
| Calculation and invalid-save checks | [test-run.txt](docs/evidence/test-run.txt) (81 passing) |

**Walkthrough video.** [docs/walkthrough-recording.mp4](docs/walkthrough-recording.mp4) (about 6 minutes) shows the same flow live: the forecast and assumptions panels, a plan that reconciles, an over-allocation blocked and fixed by hand, save and reopen with the baseline unchanged, and both failed-save modes. Its two worked examples use different numbers from the brief's: 8 + 8 hours allocated with 8 left over, then triage cut by only 12 hours (to 60) with that plan, which releases 12 and is over by 4. The behaviour is the same. The brief's exact numbers (16 + 4 with 4 left over; triage at 60, over by 8) are in the screenshots above.

## Key tradeoffs

- **One shared rules module** rather than separate client and server validation. It costs a shared folder; it means the screen and server never disagree.
- **Whole hours only.** The sample and both examples are whole numbers, and integers make the 160 reconciliation exact. Fractional hours would need a tolerance.
- **One team, one baseline, one forecast, one proposal.** The brief asks for one. The table keeps an `id`, so more proposals would be a route change, not a schema change.
- **Never auto-adjust an over-allocation.** The manager's numbers stay as typed and the screen shows the overage. Automatic fixes are listed under Next steps.
- **The server is the only store.** No local backup of unsaved edits; the leave-page warning covers accidental loss.
- **The failure switch is an environment variable at start-up**, not a request flag, so no client can trigger it.
- **Save is always enabled.** Pressing it on an invalid proposal sends nothing, shows every error and moves focus to the first one. Disabled buttons don't say why.

## Known limitations

- The screen shows a skill note only for knowledge-base work, because only that task has one in the data. That other tasks need no special skills is an assumption, not data; exceptions work may need them too.
- Whole hours only.
- One saved proposal. Managers can't keep several options to compare.
- The unit label comes from the team's `period`, but every field is `hours_per_week`. A `period` of "month" would put the wrong label on weekly numbers.
- While over-allocated, the proposed total can show more than 160 (168 in the 12-hour case: 160 baseline hours − 12 released + 20 allocated). The arithmetic is honest and saving is blocked, but it can read oddly.
- Owner and rationale errors show only after the field is visited or Save is pressed.
- When over-allocation is the only problem, the field that gets focus is marked invalid but has no message of its own; the reason is in the Totals check panel.
- No screen test for a negative or fractional value typed into the hour fields: the inputs block them, and the rules and API tests cover them.
- No test covers pressing Save on an invalid proposal straight after a failed save. The code clears the "Not saved" alert from the failed save so only one alert shows, but no test checks it.
- Reference rows are never updated after the first seed. A changed sample file needs a fresh database.

## Next steps

Each item says what would justify building it.

- **Help with over-allocation**, for example letting the manager choose which task keeps its hours, or scaling all allocations down in proportion. Build it if many managers press Save while over-allocated, or take several edits to fix it.
- **A local backup of unsaved edits.** Build it if failed saves or leave-page warnings show managers losing work, for example while offline.
- **Several proposals per forecast, so managers can compare options.** Build it if managers ask to compare plans, or keep overwriting one draft to try alternatives.
- **A read-only view for the reviewer.** Build it if managers start sending screenshots of the draft, or reviewers ask for a link they can't edit.
- **More than one team, baseline or forecast**, with a fully normalised schema. Build it when a second team or a second forecast needs to use the tool.
- **`decision` and `validation_step` fields on the proposal** (accepted, rejected or returned with a reason; pilot none, planned or done). Build them before real customers use the tool: the success measure and guardrail in `NOTES.md` can't be measured without them.

## Time and status

- **Time spent:** 297 minutes (about 5 hours), including reading the brief, planning, building, a hands-on review of the built app with follow-up changes, the handoff and the walkthrough video. The per-phase log is in [docs/time-log.md](docs/time-log.md).
- **Unfinished:** none of the brief's requirements are knowingly missing. The video walkthrough is in [docs/walkthrough-recording.mp4](docs/walkthrough-recording.mp4).
- **Not verified:**
  - Local start time on a clean machine. It is expected to be well under 10 minutes after Node 24 is installed, but nobody has timed it.
  - Browsers other than Chrome.
  - Behaviour with a real screen reader. Accessibility is covered only by tests that check roles, labels and `aria-invalid`.

## Decision and ownership notes

See `NOTES.md`.
