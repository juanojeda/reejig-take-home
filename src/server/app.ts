import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { Allocation, Proposal } from '../shared/context.ts';
import { evaluateProposal, type FieldError } from '../shared/rules.ts';
import { getContext } from './db.ts';
import { getProposal, saveProposal } from './proposals.ts';

// simulateSaveFailure makes every PUT fail with 500, to show failed-save handling.
// It is set only by whoever starts the server (SIMULATE_SAVE_FAILURE=1); clients can't turn it on.
export function createApp(db: DatabaseSync, { simulateSaveFailure = false } = {}) {
  const app = express();
  app.use(express.json());

  app.get('/api/context', (_req, res) => {
    res.json(getContext(db));
  });

  app.get('/api/proposal', (_req, res) => {
    const proposal = getProposal(db);
    if (proposal) res.json(proposal);
    else res.status(404).json({ error: 'No proposal saved yet' });
  });

  app.put('/api/proposal', (req, res) => {
    if (simulateSaveFailure) {
      res.status(500).json({ error: 'Simulated save failure' });
      return;
    }
    const ctx = getContext(db);
    const body = req.body ?? {};
    // Only the decisions are read from the client; anything else in the body is ignored.
    const result = evaluateProposal(
      {
        triage_hours: body.triage_hours,
        allocations: body.allocations,
        owner_user_id: body.owner_user_id,
        rationale: body.rationale,
      },
      ctx,
    );
    const errors: FieldError[] = [...result.errors];
    if (body.baseline_id !== ctx.baseline.id) errors.push({ field: 'baseline_id', message: 'Unknown baseline' });
    if (body.forecast_id !== ctx.forecast.id) errors.push({ field: 'forecast_id', message: 'Unknown forecast' });
    if (errors.length) {
      res.status(422).json({ errors });
      return;
    }

    const proposal: Omit<Proposal, 'id'> = {
      baseline_id: ctx.baseline.id,
      forecast_id: ctx.forecast.id,
      triage_hours: body.triage_hours,
      allocations: (body.allocations as Allocation[]).map(({ task_id, hours }) => ({ task_id, hours })),
      owner_user_id: body.owner_user_id,
      rationale: body.rationale.trim(),
      author_user_id: ctx.currentUser.id,
      status: 'draft',
      forecast_source: ctx.forecast.source,
      forecast_estimated_at: ctx.forecast.estimated_at,
      updated_at: new Date().toISOString(),
    };
    res.json(saveProposal(db, proposal));
  });

  return app;
}
