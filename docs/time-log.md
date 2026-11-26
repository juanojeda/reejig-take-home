# Time log

Kept as the work happened. Minutes are active time: where the clock ran through a break, the row says so and counts only the working minutes.

## Glossary

The Notes column was written during the work, in shorthand:

- **Grill:** a structured question-and-answer session to pin down product decisions before building. Q-numbers (Q1, Q13…) and U-numbers (U1–U8) are its numbered decisions.
- **To-spec / to-tickets:** turning the grill's decisions into a written spec, then into tickets.
- **Ticket / slice:** one thin piece of the app built end to end (screen, API and storage together) and demoable on its own. Tickets 01–06 were the original plan; 07–11 came from the review of the built app.
- **Tracer bullet:** the first slice, wiring every layer together with minimal behaviour.
- **Test seams:** the three agreed places tests attach: the rules module, the HTTP API, and the screen.
- **2-axis review:** two independent agent reviews of each change, one against coding standards and one against the spec.
- **Amendment:** a change to the spec agreed after the build started.
- **Wall clock:** elapsed time, including breaks; rows say when they differ from active time.
- **Juan:** the author.

Budget: 300 minutes in total, per the brief. Times are local (EST) on 2026-11-26. A phase starts when work on it begins and ends when it is agreed or done.

| Phase | Start | End | Minutes | Notes |
|---|---|---|---|---|
| Read + product grill | 2026-11-26 09:50 | 2026-11-26 11:49 | **90** | Start = brief + JSON download time (file birth time). Wall clock 119 min; Juan logged 90 active (breaks between). Brief budgets 25 min for framing/planning. |
| Spec (to-spec) | 2026-11-26 11:56 | 2026-11-26 12:06 | **5** | Wall clock 10 min; Juan logged 5 active. Includes test seams + Mantine choice. |
| Tickets (to-tickets) | 2026-11-26 12:06 | 2026-11-26 12:10 | **3** | Juan verified slices; content came from grill. 6 tickets in repo `.scratch/team-capacity-proposal/issues/`. |
| Build: ticket 01 (tracer bullet) | 2026-11-26 12:11 | 2026-11-26 12:15 | **4** | Repo scaffold + 3 test seams + context screen. Wall clock 4 min, incl. 2-axis review. Commit `bae7010`. |
| Build: ticket 02 (plan reallocation) | 2026-11-26 12:19 | 2026-11-26 12:23 | **4** | Rules module + editable table. Wall clock 4 min incl. 2-axis review; review caught 2 rules bugs (invalid triage showed released 72; forecast task accepted as destination). Commit `6ca365f`. Prediction: exhaustive 389k-case test < 2 s → actual ~150 ms. |
| Build: ticket 03 (save + reopen) | 2026-11-26 12:25 | 2026-11-26 12:30 | **5** | Proposal store, PUT/GET, decision record. Wall clock incl. 2-axis review. Manual restart check: PUT → kill server → restart → GET returned identical draft (same id + updated_at). Prediction miss: copy-ban regex caught "Saving keeps a draft" — rule bans "savings", narrowed regex. |
| Build: ticket 04 (invalid proposals) | 2026-11-26 12:33 | 2026-11-26 12:35 | **2** | 12 h case, field errors, server 422 on fields. Wall clock incl. 2-axis review. Review caught: 422 with no errors list would blank the screen; API test named non-finite actually sent null (JSON.stringify(1e309) → null). Open call: owner/rationale errors wait until field visited. |
| Build: ticket 05 (failed save) | 2026-11-26 12:39 | 2026-11-26 12:42 | **3** | SIMULATE_SAVE_FAILURE, failure handling, leave-page warning. Wall clock incl. 2-axis review. Live check: SIMULATE_SAVE_FAILURE=1 → PUT 500, GET 200. Review caught: README network-error steps wrong — with API down the Vite proxy answers 500, so it never produced a network error. |
| Build: between tickets + Juan's UI review | 2026-11-26 12:11 | 2026-11-26 12:43 | **14** | Build phase wall clock 32 min (12:11–12:43) minus the 18 min logged per ticket above = gaps between slices + Juan reviewing the UI. UI notes pending. |
| **Build phase total** | 2026-11-26 12:11 | 2026-11-26 12:43 | **32** | Tickets 01–05 committed (`bae7010`…`545a97f`), 68 tests. Brief budgets 150 min build. |
| UI review grill: forecast presentation | 2026-11-26 12:45 | 2026-11-26 13:06 | **21** | Juan's UI note: forecast presentation unclear. U1–U6 decided; U7–U8 (editable-column layout) scratched by Juan. Wall clock. |
| Spec amendment + ticket 07 + build | 2026-11-26 13:06 | 2026-11-26 13:08 | **2** | Forecast opportunity panel. Wall clock incl. 2-axis review. Review caught: reset button unmounted on click and dropped keyboard focus to body. |
| Tweak: "From forecast" label | 2026-11-26 13:08 | 2026-11-26 13:12 | **4** | Juan: stop the triage cell jumping — "From forecast" label at the forecast value, reset button otherwise, one fixed-height slot. Times from commits `97d224b` → `c3e0cc6`. Wall clock incl. independent review. |
| Totals check panel: discussion + spec amendment 2 + ticket 08 + build | 2026-11-26 13:12 | 2026-11-26 13:21 | **9** | Juan: Check row too verbose; replace with a panel of line items. Discussion 13:12–13:19, build 13:19–13:21. Commit `10c2d5b`. Wall clock incl. independent review. |
| Triage change editable: discussion + amendment 3 + ticket 09 + build | 2026-11-26 13:23 | 2026-11-26 13:30 | **7** | Juan: edit the forecasted change (−24), not the total (48). Range 0 to −72 (Juan first said −24; brief range is 0–72). Juan found arrow keys inverted mid-build → fixed. Review caught Save reason showing generic message for 73 → fixed in rules. Wall clock incl. reviews. |
| Assumptions block restructure: discussion + amendment 4 + build | 2026-11-26 13:31 | 2026-11-26 13:44 | **13** | Juan: skill gap repeated itself; restructure Assumptions into Data / Skills needed. Discussion from 13:31, build from 13:43. Commit incl. independent review. |
| Hard-coded copy audit: UI text that data can back | 2026-11-26 13:45 | 2026-11-26 13:48 | **3** | Juan: replace hard-coded text with reference data wherever the data supports it. Review caught `User.fictional` typed as literal `true` (flag checks dead to the compiler). Wall clock incl. review. |
| Remove "planning assumptions" sentence + "(fictional user)" | 2026-11-26 13:49 | 2026-11-26 13:51 | **2** | Juan: "Not piloted. Not measured." says all we know; fictional label is obvious. Build from 13:50. Wall clock incl. review. |
| Style data values in forecast panel | 2026-11-26 13:52 | 2026-11-26 13:53 | **1** | Juan: task name styled as a variable, same as the numbers. Review caught skill/coverage values left unstyled. Wall clock incl. review. |
| Forecast panel: Opportunity / Next steps | 2026-11-26 13:54 | 2026-11-26 13:56 | **2** | Juan: Task and Outcome overlap. Build from 13:55. Wall clock incl. review. |
| Forecast panel wording | 2026-11-26 13:57 | 2026-11-26 14:01 | **4** | Juan: wording reads weird (task names are verb phrases used as nouns). Build from 14:00. Wall clock incl. review. |
| Unslop UI copy | 2026-11-26 14:01 | 2026-11-26 14:05 | **4** | Two passes (second from review findings). Wall clock incl. review. |
| Revert units + counter; mark Assumptions data values | 2026-11-26 14:05 | 2026-11-26 14:11 | **6** | Juan: undo "hours a week" and "N of 500"; Assumptions baseline gets the Value treatment. Includes Juan's questions from 14:05. Wall clock incl. review. |
| Generic save message + required markers | 2026-11-26 14:12 | 2026-11-26 14:15 | **3** | Juan: "Can't save yet. Fix errors and try again." — long reason lists are hard to parse; required markers on owner and rationale. Build from 14:14. Wall clock incl. review. |
| Save always enabled + alert on blocked click + (required) labels | 2026-11-26 14:16 | 2026-11-26 14:21 | **5** | Juan, after UX best-practice discussion (no disabled submit). Build from 14:19. Built + tested (81); review in flight at stop. |
| Post-stop fix: blocked-save alert reappearing | 2026-11-26 14:21 | 2026-11-26 14:23 | **2** | Juan chose fix + commit. Review caught alert reappearing after fix-then-break, and a double alert after a failed save. Gap: no test for the double-alert fix. |
| **UI review + changes total** | 2026-11-26 12:43 | 2026-11-26 14:21 | — | Juan stopped build at 14:21. Tickets 07–11 + follow-ups, spec amendments 1–8. Minutes already counted in rows above. |
| Ticket 06: handoff (README, evidence, notes) | 2026-11-26 14:24 | 2026-11-26 15:21 | **27** | README (cold-read reviewed twice), docs/evidence (7 screenshots, API transcript, test run), NOTES.md in Juan's words, walkthrough script 2026-11-26 - Walkthrough script. Video not yet recorded. Wall clock 57 min minus ~30 min lunch (Juan, between 14:30 and 15:18). |
| Walkthrough: script outline, recording (Juan, from 15:28), edit | 2026-11-26 15:21 | 2026-11-26 15:49 | **28** | Recording 15:48 long; kept 0:00–7:10 (app only, per Juan), cut 29 silences >1.5 s → 6:05. Output ~/Desktop/Reejig walkthrough (edited).mp4. Over the 300-min cap. |
| Walkthrough coverage check | 2026-11-26 15:49 | 2026-11-26 15:52 | **3** | Local transcript (whisper-cpp, installed via brew). Missing vs brief: reopen, unchanged baseline. Add-on clip outlined in 2026-11-26 - Walkthrough script. |
| Walkthrough re-record + final edit | 2026-11-26 15:52 | 2026-11-26 16:13 | **21** | Brief-only outline; Juan re-recorded (7:01); coverage checked by transcript + frames (examples use 8/8 and over-by-4, noted in README); pauses cut at −40 dB (first −35 dB cut clipped quiet words; caught by transcript diff) → 6:19, ~/Desktop/Reejig walkthrough (final).mp4. README evidence links + video note (629a070). |

Used: 297 / 300 min · Remaining: 3 min

How the build rows add up: the five per-ticket rows (18 min) plus the time between tickets (14 min) make the build phase total of 32 min, which is what the total counts. The "UI review + changes total" row is a marker; its minutes are in the rows above it.
