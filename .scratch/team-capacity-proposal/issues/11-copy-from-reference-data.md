# 11 — Back UI copy with reference data

**What to build:** Replace hard-coded UI text with reference data wherever the data supports it: team name and period (new `team` reference row), the forecast's source line, task name and measured status, and each user's fictional flag.

Spec: Amendment 5 in `2026-11-26 - Team capacity proposal spec.md`.

**Status:** done

- [x] `GET /api/context` returns `team` {id, name, period}; forecast carries `measured_outcomes` (API seam test)
- [x] Title "Customer Support — capacity proposal"; units "hours/week" from `period`
- [x] Panel source line "Internal planning estimate · 2027-01-11" (no "AI-assisted")
- [x] Panel outcome uses the task name; closing line no longer names triage
- [x] Verification follows `pilot_validated` and `measured_outcomes`
- [x] ~~"(fictional user)" follows the user's `fictional` flag~~ — *superseded: label removed (Juan)*
