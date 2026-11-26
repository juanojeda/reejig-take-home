# Decision and ownership notes

## Product judgment

The decision I prioritised was giving the user a way to clearly plan the allocation of released hours, and making the information they need to justify this very clear. I intentionally left out any sophisticated flows for allocation of hours (eg. allocate all to x task, proportional allocation, etc), as I wanted to focus on data verification, and test the behaviour with real users before committing to a more complex flow.

My reading of the customer's request implies that they need a plan for their released hours before they can run a pilot. This is an assumption I'd want to validate, to ensure that we're building the right experience. I would ask them: *"What's stopping you from running a triage pilot today, and what would your manager need to see before agreeing to one?"*

The most important success measure, in my opinion, is the share of proposals that the reviewing manager decides on first time (either with acceptance or rejection with a reason). This would need some kind of approval mechanism to measure. We would also want to guard against an increase in accepted proposals that shipped without pilot or validation, by somehow measuring proposals with pilots or other validation steps.

If the baseline was able to change after the draft was saved, I would want to be able to show the manager:
- That the baseline has changed
- What has changed, specifically (eg. with comparisons between versions)

Then let them decide whether to accept the proposal (if it were still valid), or make edits and save it.

## Ownership and AI notes

**A choice.** I chose to keep fixing over-allocation manual, rather than building automatic fixes (eg. scaling allocations down in proportion). Time was a factor, but mostly I wanted to see how managers actually handle over-allocation, and whether it's a problem at all, before committing to an approach. It keeps the options open without committing to a guess. Other things I left out (eg. a local backup of edits, multiple proposals) were cut for time, and have known, simple solutions.

**A prediction.** I expected a single editing table, with the forecast shown as the starting number, to be enough for the manager to plan and justify their proposal. When I reviewed the built app myself, I found it unclear where the inputs were coming from, and what was editable. That led me to add a separate Forecast opportunity panel, showing where the forecast comes from, what it changes, and that it hasn't been piloted or measured, followed by some smaller copy and layout changes.

**A limitation.** The part I'd trust least is data concurrency. The brief says multi-user isn't required, but in my experience concurrent edits happen anyway (eg. two tabs, or two people). Saving replaces the draft with no version check, so the last save wins without any warning. I'd investigate by testing multiple sessions at once, with network throttling and network errors, to see how each affects data persistence and the user experience.

**Agent and tools.** I used Claude Code (Opus 5.5) alongside Matt Pocock's skills and workflow to flesh out the problem space and solution scope, then turn it into a spec and small end-to-end slices. Independent sub-agents reviewed each change against coding standards and against the spec. After the build, I reviewed the app myself (human in the loop), and ran smaller spec sessions to work through the changes it needed. I also kept a persistent log to track time and decisions.

**A delegated task and how I checked it.** I delegated building each slice to the agent, and checked it in three layers:
- Test-driven development on test seams agreed up front (the rules module, the API, and the screen)
- Independent agent reviews against coding standards and the spec, where a finding only counted once a failing test reproduced it (eg. an empty triage field showing "Released 72")
- My own review of the running app, which is where the forecast panel came from
