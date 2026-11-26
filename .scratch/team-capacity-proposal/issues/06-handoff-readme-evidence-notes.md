# 06 — Handoff: README, evidence, notes

**What to build:** Everything another engineer and the Reejig reviewers need, using the grill decisions and the evidence gathered while building. Not a code slice — a required deliverable with its own acceptance criteria.

**Blocked by:** 04 — Invalid proposals: help the manager fix them; 05 — Failed save keeps the manager's work

**Status:** ready-for-agent

- [ ] README: exact setup commands (local start < 10 min after prerequisites), architecture (three modules + three test seams), key tradeoffs, known limitations, next steps
- [ ] README limitations include: "no skill context = no special skill needed" is an assumption; whole hours only; singleton proposal; no UI test for negative values (blocked at input)
- [ ] README next steps include: over-allocation slices 2 (priority sharing) and 3 (proportional scaling); local backup if offline is common; multiple proposals / forecasts; reviewer read-only view; normalised schema; `decision` + `validation_step` fields
- [ ] Evidence: 24 h example, 12 h invalid case, save → reopen, unchanged baseline, failed save (both modes), app restart preserves draft
- [ ] Decision notes (≤ half page): prioritised decision + what was left out; value assumption + customer question; success measure + guardrail; baseline-changed-after-save answer
- [ ] Ownership notes: one rejected choice + constraint; one prediction vs result; one least-trusted part + how to investigate; agent/tools used, one delegated task and how it was checked
- [ ] All notes ≈ one page total
- [ ] Walkthrough (~5 min video or written with commands + screenshots), reusing evidence
- [ ] Total time and any unfinished requirements / unverified claims stated
