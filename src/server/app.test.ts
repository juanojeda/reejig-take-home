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

  expect(ctx.team).toEqual({ id: 'team_support', name: 'Customer Support', period: 'week' });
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
    measured_outcomes: null,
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

const draft = {
  baseline_id: 'baseline-1',
  forecast_id: 'opportunity_triage',
  triage_hours: 48,
  allocations: [
    { task_id: 'exceptions', hours: 16 },
    { task_id: 'knowledge', hours: 4 },
  ],
  owner_user_id: 'user-priya',
  rationale: 'Use projected capacity on exceptions and knowledge sharing; validate in a pilot.',
};

const put = (body: unknown) =>
  fetch(`${base}/api/proposal`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('GET /api/proposal is 404 before the first save', async () => {
  expect((await fetch(`${base}/api/proposal`)).status).toBe(404);
});

test('a saved draft reopens with the same decisions and server-set fields', async () => {
  const saved = await put(draft);
  expect(saved.status).toBe(200);

  const res = await fetch(`${base}/api/proposal`);
  expect(res.status).toBe(200);
  const proposal = await res.json();
  expect(proposal).toEqual({
    ...draft,
    id: expect.any(String),
    author_user_id: 'user-sam',
    status: 'draft',
    forecast_source: 'Internal planning estimate',
    forecast_estimated_at: '2027-01-11',
    updated_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
  });
  expect(await saved.json()).toEqual(proposal);
});

test('saving twice replaces the one draft', async () => {
  await put(draft);
  await put({ ...draft, triage_hours: 60, allocations: [{ task_id: 'exceptions', hours: 12 }] });
  const proposal = await (await fetch(`${base}/api/proposal`)).json();
  expect(proposal.triage_hours).toBe(60);
  expect(proposal.allocations).toEqual([{ task_id: 'exceptions', hours: 12 }]);
  expect((db.prepare('SELECT COUNT(*) AS n FROM proposals').get() as { n: number }).n).toBe(1);
});

test('saving leaves the baseline byte-identical', async () => {
  const baselineRow = () => db.prepare("SELECT data FROM reference WHERE kind = 'baseline'").get();
  const before = baselineRow();
  await put(draft);
  expect(baselineRow()).toEqual(before);
});

test('the server ignores client-sent author, status, totals and forecast copy', async () => {
  const proposal = await (
    await put({
      ...draft,
      author_user_id: 'user-jordan',
      status: 'approved',
      released: 999,
      unallocated: 999,
      forecast_source: 'Measured telemetry',
      forecast_estimated_at: '2020-01-01',
    })
  ).json();
  expect(proposal).toMatchObject({
    author_user_id: 'user-sam',
    status: 'draft',
    forecast_source: 'Internal planning estimate',
    forecast_estimated_at: '2027-01-11',
  });
  expect(proposal).not.toHaveProperty('released');
  expect(proposal).not.toHaveProperty('unallocated');
});

test('an invalid draft is rejected with field errors and nothing is stored', async () => {
  const res = await put({ ...draft, triage_hours: 60, rationale: ' ' });
  expect(res.status).toBe(422);
  const { errors } = await res.json();
  expect(errors.map((e: { field: string }) => e.field).sort()).toEqual(['allocations', 'rationale']);
  expect((await fetch(`${base}/api/proposal`)).status).toBe(404);
});

test('a draft survives a restart against the file database', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'capacity-'));
  try {
    const first = openDb(join(dir, 'app.db'));
    const s1 = createApp(first).listen(0);
    await new Promise((r) => s1.once('listening', r));
    const saved = await (
      await fetch(`http://localhost:${(s1.address() as AddressInfo).port}/api/proposal`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
    ).json();
    await new Promise((r) => s1.close(r));
    first.close();

    const second = openDb(join(dir, 'app.db'));
    const s2 = createApp(second).listen(0);
    await new Promise((r) => s2.once('listening', r));
    const res = await fetch(`http://localhost:${(s2.address() as AddressInfo).port}/api/proposal`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(saved);
    await new Promise((r) => s2.close(r));
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test.each([
  ['over-allocation', { triage_hours: 60 }, 'allocations'],
  ['negative triage', { triage_hours: -1 }, 'triage_hours'],
  ['fractional triage', { triage_hours: 47.5 }, 'triage_hours'],
  ['triage as a string', { triage_hours: '48' }, 'triage_hours'],
  ['triage above 72', { triage_hours: 73 }, 'triage_hours'],
  ['null allocation', { allocations: [{ task_id: 'exceptions', hours: null }] }, 'allocations.exceptions'],
  ['negative allocation', { allocations: [{ task_id: 'exceptions', hours: -4 }] }, 'allocations.exceptions'],
  ['unknown task', { allocations: [{ task_id: 'coaching', hours: 4 }] }, 'allocations.coaching'],
  ['unknown owner', { owner_user_id: 'user-nobody' }, 'owner_user_id'],
  ['empty rationale', { rationale: '' }, 'rationale'],
  ['overlong rationale', { rationale: 'x'.repeat(501) }, 'rationale'],
  ['wrong baseline', { baseline_id: 'baseline-0' }, 'baseline_id'],
])('PUT rejects %s with 422 and leaves the stored draft unchanged', async (_name, change, field) => {
  const stored = await (await put(draft)).json();
  const res = await put({ ...draft, ...change });
  expect(res.status).toBe(422);
  const { errors } = await res.json();
  expect(errors).toContainEqual({ field, message: expect.any(String) });
  expect(await (await fetch(`${base}/api/proposal`)).json()).toEqual(stored);
});

test('a body that is not an object is rejected with 422', async () => {
  const res = await put([1, 2, 3]);
  expect(res.status).toBe(422);
});

test('a non-finite number in the raw JSON (1e309 parses to Infinity) is rejected with 422', async () => {
  const raw = JSON.stringify({ ...draft, allocations: [] }).replace('"allocations":[]', '"allocations":[{"task_id":"exceptions","hours":1e309}]');
  const res = await fetch(`${base}/api/proposal`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: raw });
  expect(res.status).toBe(422);
  expect((await res.json()).errors).toContainEqual({ field: 'allocations.exceptions', message: expect.any(String) });
  expect((await fetch(`${base}/api/proposal`)).status).toBe(404);
});

test('with simulated save failure, PUT returns 500 and the stored draft is unchanged', async () => {
  const stored = await (await put(draft)).json();
  const failing = createApp(db, { simulateSaveFailure: true }).listen(0);
  await new Promise((r) => failing.once('listening', r));
  const failingBase = `http://localhost:${(failing.address() as AddressInfo).port}`;
  try {
    const res = await fetch(`${failingBase}/api/proposal`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...draft, rationale: 'Changed my mind.' }),
    });
    expect(res.status).toBe(500);
    expect(await (await fetch(`${failingBase}/api/proposal`)).json()).toEqual(stored);
  } finally {
    await new Promise((r) => failing.close(r));
  }
});
