# Decision and ownership notes

## Product judgment

**The decision I prioritised.** The manager plans how to reallocate the forecast's released hours, so they can propose the plan to their own manager. The screen shows uncertainty next to the numbers it affects, instead of a warning the manager has to click through first. I left out an approval workflow, a way to compare several proposals, cost and headcount figures, automatic fixes for over-allocation, and anything that would treat projected hours as measured savings.

**The assumption I would validate first.** The customer needs a reallocation plan before they can run a pilot. Their request implies it, because they say "We haven't run a pilot yet". If that assumption is wrong, the product solves the wrong problem. I would ask them: *"What's stopping you from running a triage pilot today, and what would your manager need to see before agreeing to one?"*

**Success measure.** The share of proposals that the reviewing manager decides on first time, by accepting them or rejecting them with a reason, instead of sending them back for rework. **Guardrail.** The share of accepted proposals that the team acts on without a pilot or a validation step. The app can't measure either yet, because both need `decision` and `validation_step` fields on the proposal.

**If the baseline changed after a draft was saved.** Tell the manager the baseline has changed, highlight what changed, and show how that affects their proposal. Then let them edit the proposal, or accept the change and save.

## Ownership and AI notes

**A choice.** I didn't build automatic fixes for over-allocation, such as scaling allocations down in proportion, and kept the fix manual. Time was one reason. The bigger reason is that a manual fix lets us see how managers handle over-allocation, and whether it's a problem at all, before we choose an approach. It keeps the options open without committing to a guess. I also left out a local backup of edits and support for several proposals, but only for time, and both have known, easy solutions.

**A prediction.** The first meaningful check was my own hands-on review of the UI after the build was feature-complete. I expected a single editing table, with the forecast shown only as the starting number, to be enough. When I used it, I found it unclear, because nothing showed where the inputs came from. That led to a separate Forecast opportunity panel. It says where the forecast comes from, what it changes, and that nobody has piloted or measured it. Smaller copy and layout changes followed.

**A limitation.** I trust data concurrency least. The brief says multi-user isn't required, but two saves can still collide, from two tabs or two people. Saving replaces the one draft without a version check, so the last save wins without warning. To investigate, I'd open two sessions at once in two tabs, then test with network throttling and network errors. I'd look at how each case affects what the app saves and what the manager sees.

**Agent and tools.** I used Claude Code, running Claude Opus 5.5, with Matt Pocock's Claude Code skills and workflow. With them I explored the problem and the scope of the solution, then turned both into a spec and a set of small build slices, each one end to end. Independent sub-agents reviewed each change against the coding standards and against the spec. After the build, I reviewed the running app myself and ran short spec sessions to work out the changes it needed. A persistent log tracked time and decisions.

**A delegated task and how I checked it.** I delegated building each slice to the agent, and checked it in three layers. First, the agent wrote tests before the code, at three test points we agreed before the build: the rules module, the HTTP API, and the screen. Second, independent agents reviewed each change against the coding standards and the spec. A finding only counted once a failing test reproduced it. For example, a reviewer found that an empty triage field made the screen show "Released 72", and a test reproduced that before the fix. Third, I reviewed the running app myself, which is where the forecast panel came from.
