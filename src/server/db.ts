import { DatabaseSync } from 'node:sqlite';
import sample from '../../data/team-capacity-sample.json' with { type: 'json' };
import type { Baseline, Context, Forecast, Skill, Team, User } from '../shared/context.ts';

// The sample has no people, so we seed clearly fictional users.
const USERS: User[] = [
  { id: 'user-sam', name: 'Sam Okafor', title: 'Support Manager', fictional: true },
  { id: 'user-priya', name: 'Priya Nair', title: 'Team Lead', fictional: true },
  { id: 'user-jordan', name: 'Jordan Lee', title: 'Head of Customer Operations', fictional: true },
];

// No authentication: the logged-in user is hard-coded.
const CURRENT_USER_ID = 'user-sam';

export function openDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS reference (
      kind TEXT NOT NULL,
      id   TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (kind, id)
    );
    CREATE TABLE IF NOT EXISTS proposals (
      id                    TEXT PRIMARY KEY,
      baseline_id           TEXT NOT NULL,
      forecast_id           TEXT NOT NULL UNIQUE,
      triage_hours          INTEGER NOT NULL CHECK (triage_hours >= 0),
      allocations           TEXT NOT NULL,
      owner_user_id         TEXT NOT NULL,
      author_user_id        TEXT NOT NULL,
      rationale             TEXT NOT NULL CHECK (length(trim(rationale)) BETWEEN 1 AND 500), -- RATIONALE_MAX in rules.ts
      status                TEXT NOT NULL CHECK (status = 'draft'),
      forecast_source       TEXT NOT NULL,
      forecast_estimated_at TEXT NOT NULL,
      updated_at            TEXT NOT NULL
    ) STRICT;
  `);
  seedReference(db);
  return db;
}

// Reference rows are written once, on first start, and never again.
function seedReference(db: DatabaseSync) {
  const { baseline, opportunity, team, allowed_allocation_task_ids, skill_context, measured_outcomes, period } = sample;
  const rows: [string, string, object][] = [
    ['team', team.id, { id: team.id, name: team.name, period }],
    ['baseline', baseline.id, { ...baseline, roles: team.roles.map(({ id, name }) => ({ id, name })) }],
    ['forecast', opportunity.id, { ...opportunity, allowed_allocation_task_ids, measured_outcomes }],
    ['skill', skill_context.task_id, skill_context],
    ...USERS.map((u): [string, string, object] => ['user', u.id, u]),
  ];
  const insert = db.prepare('INSERT OR IGNORE INTO reference (kind, id, data) VALUES (?, ?, ?)');
  for (const [kind, id, data] of rows) insert.run(kind, id, JSON.stringify(data));
}

function readKind<T>(db: DatabaseSync, kind: string): T[] {
  return db
    .prepare('SELECT data FROM reference WHERE kind = ? ORDER BY rowid')
    .all(kind)
    .map((r) => JSON.parse(r.data as string) as T);
}

export function getContext(db: DatabaseSync): Context {
  const users = readKind<User>(db, 'user');
  return {
    // ponytail: one team, one baseline, one forecast — pick the only row.
    team: readKind<Team>(db, 'team')[0],
    baseline: readKind<Baseline>(db, 'baseline')[0],
    forecast: readKind<Forecast>(db, 'forecast')[0],
    skills: readKind<Skill>(db, 'skill'),
    users,
    currentUser: users.find((u) => u.id === CURRENT_USER_ID)!,
  };
}
