import { createApp } from './app.ts';
import { openDb } from './db.ts';

const port = Number(process.env.PORT ?? 3001);
const db = openDb(process.env.DB_PATH ?? `${import.meta.dirname}/../../data/app.db`);
const simulateSaveFailure = process.env.SIMULATE_SAVE_FAILURE === '1';
createApp(db, { simulateSaveFailure }).listen(port, () =>
  console.log(`API on http://localhost:${port}${simulateSaveFailure ? ' (every save will fail: SIMULATE_SAVE_FAILURE=1)' : ''}`),
);
