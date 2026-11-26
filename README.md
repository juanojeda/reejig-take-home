# Team capacity proposal

A single screen where a Customer Support manager plans how to use projected released triage hours.

All data is fictional. See `data/team-capacity-sample.json`.

## Prerequisites

- Node.js 24 or later (the server runs TypeScript natively and uses the built-in `node:sqlite`)
- npm

## Run

```sh
npm install      # install dependencies
npm run dev      # API on http://localhost:3001, app on http://localhost:5173
npm test         # all tests (rules, HTTP API, screen)
npm run typecheck
```

On first start the server creates `data/app.db` and seeds the reference data (baseline, forecast, skill context, users) from the sample JSON. Later starts leave those rows untouched. Delete `data/app.db` to start fresh. Set `DB_PATH` or `PORT` to override the defaults.

The seeded users (Sam Okafor, Priya Nair, Jordan Lee) are fictional. The sample data names no people. The logged-in user is hard-coded to Sam Okafor; there is no authentication.

## Layout

| Path | What it holds |
| --- | --- |
| `src/shared/rules.ts` | Proposal rules: the only place calculation and validation rules live. Used by screen and server. |
| `src/shared/context.ts` | Shapes of the reference data. |
| `src/server/db.ts` | SQLite schema, reference seed, reference reads. |
| `src/server/app.ts` | HTTP API (Express). |
| `src/web/App.tsx` | The proposal screen (React + Mantine). |

## Tests

Three seams, all run by `npm test`:

1. **Rules** (`src/shared/rules.test.ts`): pure function tests.
2. **HTTP API** (`src/server/app.test.ts`): the real Express app on in-memory SQLite, called with `fetch`.
3. **Screen** (`src/web/App.test.tsx`): the whole app in jsdom, `fetch` stubbed at the network edge, queried by visible text.
