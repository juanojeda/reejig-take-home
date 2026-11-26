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

## Reproducing a failed save

Two ways, both reproducible locally:

1. **Server error (500).** Start the API with saves switched off:

   ```sh
   SIMULATE_SAVE_FAILURE=1 npm run dev
   ```

   Every `PUT /api/proposal` returns 500. Reads still work. Only whoever starts the server can turn this on; no request can.

2. **Network error.** Open the app, then press Ctrl-C in the terminal running `npm run dev`. This stops both the API and the web server, but the open tab keeps working. Press Save: the request can't connect. Run `npm run dev` again and press Save to retry.

   (Stopping only the API does not give a network error: the web server's `/api` proxy answers with a 500 instead.)

In both cases the screen shows "Not saved — your changes are kept. Try again.", keeps every edit, leaves the last-saved time as it was, and Save stays available. With unsaved changes, closing or refreshing the tab triggers the browser's leave-page warning.

## Layout

| Path | What it holds |
| --- | --- |
| `src/shared/rules.ts` | Proposal rules: the only place calculation and validation rules live. Used by screen and server. |
| `src/shared/context.ts` | Shapes of the reference data. |
| `src/server/db.ts` | SQLite schema, reference seed, reference reads. |
| `src/server/app.ts` | HTTP API (Express): `GET /api/context`, `GET`/`PUT /api/proposal`. |
| `src/server/proposals.ts` | Proposal store (one draft). |
| `src/web/App.tsx` | The proposal screen (React + Mantine). |

## Tests

Three seams, all run by `npm test`:

1. **Rules** (`src/shared/rules.test.ts`): pure function tests.
2. **HTTP API** (`src/server/app.test.ts`): the real Express app on in-memory SQLite, called with `fetch`.
3. **Screen** (`src/web/App.test.tsx`): the whole app in jsdom, `fetch` stubbed at the network edge, queried by visible text.
