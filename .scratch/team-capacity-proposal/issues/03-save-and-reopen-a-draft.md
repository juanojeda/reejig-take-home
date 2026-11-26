# 03 — Save and reopen a draft

**What to build:** The manager picks an accountable owner from a list of (fictional) users, writes a short rationale, and saves the proposal as a draft. Refreshing the page or restarting the app reopens it. Before the first save the status reads "Not saved yet"; after, "Draft — not approved" with the last-saved time, the author and the owner. A loading state shows while data loads, and editing is not possible until the saved draft (if any) has arrived.

The server owns the singleton proposal: `GET /api/proposal` (200, or 404 → screen starts from the forecast) and `PUT /api/proposal` (create or replace). The client sends decisions only (`baseline_id`, `forecast_id`, `triage_hours`, `allocations`, `owner_user_id`, `rationale`). The server runs the shared rules module, derives all totals, and sets author (hard-coded fake logged-in user), status `draft`, a copy of the forecast source and date, and `updated_at`. The proposals table enforces whole hours ≥ 0, status `draft`, non-empty rationale with a length cap, and one proposal per forecast. The baseline is never written.

**Blocked by:** 02 — Plan the reallocation on screen

**Status:** ready-for-agent

- [ ] API: valid `PUT` then `GET` returns the same decisions plus server-set fields (save/reopen)
- [ ] API: baseline reference row is byte-identical before and after a save
- [ ] API: client-sent author, status, totals or forecast copy are ignored
- [ ] API: `GET /api/proposal` with no draft returns 404
- [ ] Draft survives a server restart against the file database (manual check, recorded as evidence)
- [ ] Screen: "Not saved yet" before first save; "Draft — not approved", last-saved time, author and owner after (usability seam test)
- [ ] Screen: reopening loads the saved triage, allocations, owner and rationale
- [ ] Screen: loading state shown until context and proposal have loaded
- [ ] Owner is chosen from a dropdown; no free text
