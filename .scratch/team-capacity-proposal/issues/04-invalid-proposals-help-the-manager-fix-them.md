# 04 — Invalid proposals: help the manager fix them

**What to build:** When the proposal breaks a rule, the manager's values stay exactly as entered and the screen says what is wrong and where. The 12 h case: with 16 exceptions + 4 knowledge allocated, changing triage to 60 releases only 12 hours; the screen shows "Allocated 20 h but only 12 h released — over by 8 h", highlights both allocation fields, and disables save with the reason shown next to the button. The manager fixes it by hand (lower an allocation or move triage back). Nothing is ever auto-adjusted. Empty or overlong rationale and a missing owner show errors on their fields.

At the server boundary, any `PUT` that breaks the rules returns 422 with `{errors: [{field, message}]}` and stores nothing. The screen shows server field errors on the same fields as client-side errors.

**Blocked by:** 03 — Save and reopen a draft

**Status:** ready-for-agent

- [ ] Rules: triage 60 with 16 + 4 allocated → invalid, overage 8, input values unchanged
- [ ] Rules: empty/whitespace rationale, overlong rationale and unknown owner are field errors
- [ ] API: over-allocation, negative, non-integer, non-finite, triage > 72, unknown task, unknown owner, bad rationale → 422 with field errors; database unchanged (API seam tests)
- [ ] Screen: 12 h case shows exact overage, keeps 16 and 4 in their fields, highlights both, disables save with a visible reason (usability seam test)
- [ ] Screen: lowering allocations to fit re-enables save
- [ ] Screen: a 422 from the server shows each error on its field
