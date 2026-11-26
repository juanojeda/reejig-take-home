# 01 — Baseline and assumptions on screen

**What to build:** The tracer bullet through every layer. A manager opens the app and sees the Customer Support team's current week: all five tasks with role and baseline hours, totalling 160. The baseline is labelled as the manager's planning input (2027-01-08), not verified or measured. The triage forecast is shown with its source (internal planning estimate for AI-assisted triage), date (2027-01-11) and "not piloted, not measured". The knowledge row always shows "Needs: knowledge-base writing · Coverage: unknown". Tasks with no skill context show no skill note. Reference data (baseline, forecast, skill, fictional users) is seeded from the sample JSON on first start and never written again. Served by `GET /api/context`, which also returns a hard-coded current user.

Sets up the repo (TypeScript, Vite + React + Mantine, Express, `node:sqlite`, Vitest) and all three test seams with at least one passing test each.

**Blocked by:** None — can start immediately.

**Status:** done

- [x] One command installs dependencies; one command starts frontend and server; one command runs all tests
- [x] First start seeds reference rows (`baseline`, `forecast`, `skill`, `user`) from the sample JSON; restart does not duplicate or overwrite them
- [x] `GET /api/context` returns baseline, forecast, skills, users and current user (API seam test)
- [x] Screen shows five tasks with role and baseline hours, total 160
- [x] Baseline caveat and forecast source/date/"not piloted, not measured" are visible
- [x] Skill note is visible on the knowledge row; no skill note on other rows (usability seam test, jsdom with `matchMedia` + `ResizeObserver` stubs)
- [x] Rules module exists with one passing test (seam wired; rules come in 02)
- [x] No copy says "savings", shows dollars, or calls the forecast a recommendation / AI estimate
- [x] Seed users are labelled fictional — *superseded (spec Amendment 5): no on-screen label; README says the seed users are fictional*
- [x] README has prerequisites and run/test commands
