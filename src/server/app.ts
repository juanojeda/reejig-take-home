import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getContext } from './db.ts';

export function createApp(db: DatabaseSync) {
  const app = express();
  app.get('/api/context', (_req, res) => {
    res.json(getContext(db));
  });
  return app;
}
