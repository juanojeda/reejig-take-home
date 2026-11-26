# 09 — Edit the triage change, not the total

**What to build:** Move the triage input from the Proposed column to the Change column, so every editable field sits in Change and Proposed is calculated on every row. The field has a fixed "−" prefix and takes the size of the reduction, 0–72; it starts at the forecast change (−24). The screen converts it to triage hours (72 − reduction) before the rules module, so rules, API and stored draft are unchanged. The "From forecast" / "Reset to forecast (−24)" slot moves with the field.

Spec: Amendment 3 in `2026-11-26 - Team capacity proposal spec.md` (story 6 amended).

**Blocked by:** 07 — Forecast opportunity panel

**Status:** done

- [x] Triage row: Change cell is the editable field showing −24; Proposed cell shows 48 (usability seam test)
- [x] Typing 12 gives proposed 60 and released 12; totals follow
- [x] Typing 73 shows "Must be from 0 to 72"; empty shows "Required"
- [x] "From forecast" at −24; "Reset to forecast (−24)" otherwise; reset restores −24 and focuses the field
- [x] A saved draft reopens with the triage change shown as a reduction (e.g. triage 60 → −12)
- [x] Field label "Reduced hours: Triage incoming requests"
