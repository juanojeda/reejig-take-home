import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { Proposal } from '../shared/context.ts';

// The one proposal (a singleton: one team, one forecast; the table allows one per forecast).
// Callers validate with the rules module first; the table's constraints are the last line of defence.

export function getProposal(db: DatabaseSync): Proposal | null {
  const row = db.prepare('SELECT * FROM proposals LIMIT 1').get();
  return row ? { ...(row as unknown as Proposal), allocations: JSON.parse(row.allocations as string) } : null;
}

export function saveProposal(db: DatabaseSync, p: Omit<Proposal, 'id'>): Proposal {
  db.prepare(
    `INSERT INTO proposals (id, baseline_id, forecast_id, triage_hours, allocations, owner_user_id, author_user_id,
                            rationale, status, forecast_source, forecast_estimated_at, updated_at)
     VALUES (:id, :baseline_id, :forecast_id, :triage_hours, :allocations, :owner_user_id, :author_user_id,
             :rationale, :status, :forecast_source, :forecast_estimated_at, :updated_at)
     ON CONFLICT (forecast_id) DO UPDATE SET
       baseline_id = excluded.baseline_id, triage_hours = excluded.triage_hours,
       allocations = excluded.allocations, owner_user_id = excluded.owner_user_id,
       author_user_id = excluded.author_user_id, rationale = excluded.rationale, status = excluded.status,
       forecast_source = excluded.forecast_source, forecast_estimated_at = excluded.forecast_estimated_at,
       updated_at = excluded.updated_at`,
  ).run({ ...p, id: randomUUID(), allocations: JSON.stringify(p.allocations) });
  return getProposal(db)!;
}
