# 02 — Plan the reallocation on screen

**What to build:** The manager plans in the table. Triage's proposed cell starts at the forecast value (48) and is labelled as such; the manager can set any whole number 0–72, and the screen notes when it differs from the forecast. Exceptions and knowledge get editable "added hours" cells; coaching and quality stay read-only. The table shows baseline, change and proposed hours for every task. Footer rows show released, allocated and unallocated hours for the week, and the check that proposed task totals plus unallocated equal 160. Everything updates as the manager types. Nothing is saved yet.

All calculation and validation lives in the shared rules module: decisions + reference data in; released, allocated, unallocated, proposed totals, reconciliation, valid flag and field errors out. It never mutates its input. An emptied number input maps to a "required" error before reaching the module.

**Blocked by:** 01 — Baseline and assumptions on screen

**Status:** ready-for-agent

- [ ] Rules: 24 h example from the sample's `example_proposal` → released 24, allocated 20, unallocated 4, task totals 156, + unallocated = 160
- [ ] Rules: exhaustive invariant test over triage 0–72 × exceptions 0–72 × knowledge 0–72 — valid ⇔ e + k ≤ 72 − t; valid ⇒ totals + unallocated = 160; input never mutated
- [ ] Rules: table test rejects `NaN`, `Infinity`, `-1`, `1.5`, `"12"`, `null`, `1e309`, triage > 72, unknown destination task
- [ ] Screen: triage starts at 48, labelled as the forecast value; shows a difference note when changed
- [ ] Screen: entering 16 exceptions and 4 knowledge shows released 24 / allocated 20 / unallocated 4 and the 160 check (usability seam test)
- [ ] Screen: all five rows show baseline, change and proposed hours
- [ ] Editable cells also read as display values (styling)
- [ ] Empty input shows a "required" error on that field
