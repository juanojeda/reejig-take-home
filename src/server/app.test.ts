import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import type { Context } from '../shared/context.ts';

let db: DatabaseSync;
let server: Server;
let base: string;

beforeEach(async () => {
  db = openDb(':memory:');
  server = createApp(db).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterEach(async () => {
  await new Promise((r) => server.close(r));
  db.close();
});

test('GET /api/context returns the seeded reference data and the current user', async () => {
  const res = await fetch(`${base}/api/context`);
  expect(res.status).toBe(200);
  const ctx: Context = await res.json();

  expect(ctx.baseline.id).toBe('baseline-1');
  expect(ctx.baseline.source).toBe('Team manager planning input');
  expect(ctx.baseline.updated_at).toBe('2027-01-08');
  expect(ctx.baseline.is_measured_telemetry).toBe(false);
  expect(ctx.baseline.tasks.map((t) => [t.id, t.hours_per_week])).toEqual([
    ['triage', 72],
    ['exceptions', 36],
    ['knowledge', 12],
    ['coaching', 24],
    ['quality', 16],
  ]);
  expect(ctx.baseline.roles.map((r) => r.name)).toEqual(['Support Specialist', 'Team Lead']);

  expect(ctx.forecast).toMatchObject({
    task_id: 'triage',
    proposed_hours_per_week: 48,
    source: 'Internal planning estimate',
    estimated_at: '2027-01-11',
    pilot_validated: false,
    allowed_allocation_task_ids: ['exceptions', 'knowledge'],
  });

  expect(ctx.skills).toEqual([expect.objectContaining({ task_id: 'knowledge', coverage: null })]);

  expect(ctx.users.length).toBeGreaterThan(0);
  expect(ctx.users.every((u) => u.fictional)).toBe(true);
  expect(ctx.users).toContainEqual(ctx.currentUser);
});

test('reopening the database neither duplicates nor overwrites reference rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'capacity-'));
  const count = (d: DatabaseSync) => (d.prepare('SELECT COUNT(*) AS n FROM reference').get() as { n: number }).n;
  try {
    const first = openDb(join(dir, 'test.db'));
    const before = count(first);
    first.prepare("UPDATE reference SET data = json_set(data, '$.marker', 1) WHERE kind = 'baseline'").run();
    first.close();

    const second = openDb(join(dir, 'test.db'));
    const row = second.prepare("SELECT data FROM reference WHERE kind = 'baseline'").get() as { data: string };
    expect(count(second)).toBe(before);
    expect(JSON.parse(row.data).marker).toBe(1);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
