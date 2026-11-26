import { createApp } from './app.ts';
import { openDb } from './db.ts';

const port = Number(process.env.PORT ?? 3001);
const db = openDb(process.env.DB_PATH ?? `${import.meta.dirname}/../../data/app.db`);
createApp(db).listen(port, () => console.log(`API on http://localhost:${port}`));
