# 07 — Forecast opportunity panel

**What to build:** A read-only "Forecast opportunity" panel above the proposal table answers three questions the screen left open: where the forecast comes from, whether it has been piloted or measured, and what it changes in the proposal. It shows the source and date, the task line (72 → 48 hours/week, −24), "Not piloted. Not measured." with "Based on planning assumptions, not observed results.", and an outcome block: the hours released at the forecast value, the destinations they can go to (with the knowledge-base skill note), and that the proposal below starts triage at the forecast value and can be changed. All numbers and names come from the reference data.

In the table, the triage cell loses its "Forecast value" / "Differs from forecast" captions. When triage differs from the forecast, a "Reset to forecast (48)" link appears; clicking it restores the forecast value and every total. The Assumptions block is unchanged.

Spec: Amendment 1 in `2026-11-26 - Team capacity proposal spec.md` (stories 49–51, story 7 amended).

**Blocked by:** 02 — Plan the reallocation on screen

**Status:** done

- [x] Panel sits above the table and shows source, date, not piloted / not measured, the task line 72 → 48 (−24), 24 released, both destinations and the skill note (usability seam test)
- [x] Panel has no edit controls
- [x] Panel never says "AI forecast", "savings", or calls the forecast a recommendation
- [x] Triage shows a quiet "From forecast" label at the forecast value, in the same fixed-height slot as the reset link (revised after build)
- [x] Changing triage shows "Reset to forecast (48)"; clicking it restores 48 and the totals (usability seam test)
- [x] Assumptions block still lists baseline, forecast and skill gap

*Superseded copy (spec Amendment 5): the "Based on planning assumptions, not observed results." sentence is removed.*
