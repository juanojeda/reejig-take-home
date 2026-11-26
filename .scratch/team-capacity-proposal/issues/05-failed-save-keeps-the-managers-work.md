# 05 — Failed save keeps the manager's work

**What to build:** If a save fails, the manager loses nothing. Starting the server with `SIMULATE_SAVE_FAILURE=1` makes every `PUT /api/proposal` return 500 — a reproducible failure only the operator can switch on (no client-triggerable flag). The screen handles a 500 and a network error (server stopped) the same way: edits stay on screen, a clear "Not saved — your changes are kept" message appears, the last-saved time does not change, and save stays available to retry. While there are unsaved changes, leaving or refreshing the page triggers the browser's native leave-page warning.

**Blocked by:** 03 — Save and reopen a draft

**Status:** ready-for-agent

- [ ] API: with `SIMULATE_SAVE_FAILURE=1`, `PUT` returns 500 and the stored proposal is unchanged (API seam test)
- [ ] Screen: a 500 shows the "not saved, changes kept" message; edits remain; save is enabled (usability seam test)
- [ ] Screen: a rejected `fetch` (network error) behaves the same (usability seam test)
- [ ] Screen: retry after the failure clears succeeds once the server recovers
- [ ] Unsaved changes trigger the native leave-page warning; no warning when everything is saved
- [ ] README documents how to reproduce both failure modes
