# Decision and ownership notes

## Product judgment

**The decision I prioritised.** Planning how to reallocate the forecast's released hours, so the manager can propose the plan to their own manager. Uncertainty is shown next to the numbers it affects, not as a warning the manager has to click through first. I left out: approval workflow, comparing several proposals, cost or headcount figures, automatic fixes for over-allocation, and anything that would treat projected hours as measured savings.

**The assumption I would validate first.** That the plan has value: that the customer needs a reallocation plan before they can run a pilot. Their request implies it ("We haven't run a pilot yet"), and if it's wrong the product solves the wrong problem. The question I would ask: *"What's stopping you from running a triage pilot today, and what would your manager need to see before agreeing to one?"*

**Success measure.** The share of proposals decided first time, accepted or rejected with a reason, rather than sent back for rework. **Guardrail:** the share of accepted proposals acted on without a pilot or validation step. Neither can be measured yet: both need `decision` and `validation_step` fields on the proposal.

**If the baseline changed after a draft was saved.** Tell the manager the baseline has changed, highlight what changed, and show how that affects their proposal. Then let them edit the proposal, or accept the change and save.

## Ownership and AI notes

**A choice.** I rejected building automatic fixes for over-allocation, such as scaling allocations down in proportion, and kept the fix manual. Partly for time. But manual also lets us see how managers actually handle it, and whether it's a problem at all, before choosing an approach. It keeps the options open without committing to a guess. Other things I left out (a local backup of edits, several proposals) were cut for time and have known, easy solutions.

**A prediction.** The first meaningful check was my own hands-on review of the UI after the build was feature-complete. I expected a single editing table, with the forecast shown only as the starting number, to be enough. Using it, I found it unclear: nothing showed where the inputs came from. That led to a separate Forecast opportunity panel that says where the forecast comes from, what it changes, and that it hasn't been piloted or measured, followed by smaller copy and layout changes.

**A limitation.** Data concurrency. The brief says multi-user isn't required, but two saves can still collide (two tabs, or two people). Saving replaces the one draft with no version check, so the last save wins without warning. I'd investigate with two sessions open at once (two tabs), then with network throttling and network errors, to see how each affects what gets saved and what the manager sees.

**Agent and tools.** I used Claude Code (Claude Opus 5.5) with Matt Pocock's Claude Code skills and workflow to explore the problem and the solution's scope, then turn them into a spec and a set of small, end-to-end build slices. Independent sub-agents reviewed each change against the coding standards and against the spec. After the build I reviewed the running app myself (human in the loop) and ran short spec sessions to work out the changes it needed. A persistent log tracked time and decisions.

**A delegated task and how I checked it.** I delegated building each slice to the agent, and checked it in three layers. First, test-driven development at three test points agreed before any code was written: the rules module, the HTTP API, and the screen. Second, independent agents reviewed each change against the coding standards and the spec, and a finding only counted once a failing test reproduced it (for example, an empty triage field made the screen show "Released 72"). Third, I reviewed the running app myself, which is where the forecast panel came from.
