# 10 — Assumptions block: Data and Skills needed

**What to build:** Restructure the Assumptions block into "Data" (baseline, forecast opportunity) and "Skills needed" (skill, coverage, and the source's note shown as written with note styling). Every value comes from the reference data; only labels are fixed. Removes the repeated "coverage unknown" from the skill gap line.

Spec: Amendment 4 in `2026-11-26 - Team capacity proposal spec.md`.

**Status:** done

- [x] Data: "Baseline: Team manager planning input (baseline-1), updated 2027-01-08. Not measured by telemetry."
- [x] Data: "Forecast opportunity: Triage incoming requests 72 → 48 hours/week. Not validated by a pilot."
- [x] Skills needed: "Knowledge-base writing: coverage unknown." plus "Note: …" in note styling
- [x] Flags drive the wording (`is_measured_telemetry`, `pilot_validated`)
