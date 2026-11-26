// Proposal rules: the only place calculation and validation rules live.
// Pure functions, shared by the screen and the server. Inputs are `unknown`
// where they can come straight from a request body.

import type { Baseline, Forecast, User } from './context.ts';

export type UncheckedDecisions = { triage_hours: unknown; allocations: unknown; owner_user_id: unknown; rationale: unknown };

export const RATIONALE_MAX = 500;
export type FieldError = { field: string; message: string };
export type TaskLine = { id: string; baseline: number; change: number; proposed: number };

export type ProposalResult = {
  released: number;
  allocated: number;
  unallocated: number;
  tasks: TaskLine[];
  proposedTotal: number;
  /** proposed task totals + unallocated; must equal the baseline total */
  reconciliation: number;
  /** reconciliation equals the baseline total and no hours are over-allocated */
  reconciles: boolean;
  valid: boolean;
  errors: FieldError[];
};

type Reference = {
  baseline: Pick<Baseline, 'tasks'>;
  forecast: Pick<Forecast, 'task_id' | 'allowed_allocation_task_ids'>;
  users: Pick<User, 'id'>[];
};

export function totalHours(tasks: { hours_per_week: number }[]): number {
  return tasks.reduce((sum, t) => sum + t.hours_per_week, 0);
}

const isWholeHours = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export function evaluateProposal(decisions: UncheckedDecisions, { baseline, forecast, users }: Reference): ProposalResult {
  const errors: FieldError[] = [];
  const baselineTriage = baseline.tasks.find((t) => t.id === forecast.task_id)!.hours_per_week;

  // An invalid triage value releases nothing; invalid allocations add nothing.
  // The screen can still show honest totals while errors are shown.
  let triage = baselineTriage;
  const t = decisions.triage_hours;
  if (typeof t === 'number' && Number.isInteger(t) && (t < 0 || t > baselineTriage)) {
    errors.push({ field: 'triage_hours', message: `Must be from 0 to ${baselineTriage}` });
  } else if (!isWholeHours(t)) {
    errors.push({ field: 'triage_hours', message: 'Enter a whole number of hours, 0 or more' });
  } else {
    triage = t;
  }

  const added = new Map<string, number>();
  if (!Array.isArray(decisions.allocations)) {
    errors.push({ field: 'allocations', message: 'Allocations must be a list' });
  } else {
    for (const a of decisions.allocations as unknown[]) {
      if (typeof a !== 'object' || a === null || typeof (a as { task_id?: unknown }).task_id !== 'string') {
        errors.push({ field: 'allocations', message: 'Each allocation needs a task and hours' });
        continue;
      }
      const { task_id, hours } = a as { task_id: string; hours: unknown };
      const field = `allocations.${task_id}`;
      if (task_id === forecast.task_id || !forecast.allowed_allocation_task_ids.includes(task_id)) {
        errors.push({ field, message: 'You can add hours only to the allowed tasks' });
      } else if (added.has(task_id)) {
        errors.push({ field, message: 'You listed this task more than once' });
      } else if (!isWholeHours(hours)) {
        errors.push({ field, message: 'Enter a whole number of hours, 0 or more' });
      } else {
        added.set(task_id, hours);
      }
    }
  }

  const released = baselineTriage - triage;
  const allocated = [...added.values()].reduce((s, h) => s + h, 0);
  const unallocated = released - allocated;
  if (unallocated < 0) {
    errors.push({
      field: 'allocations',
      message: `Allocated ${allocated} hours, but the plan releases only ${released}. Over by ${-unallocated} hours`,
    });
  }

  if (!users.some((u) => u.id === decisions.owner_user_id)) {
    errors.push({ field: 'owner_user_id', message: 'Choose an accountable owner' });
  }
  const rationale = typeof decisions.rationale === 'string' ? decisions.rationale.trim() : '';
  if (!rationale) {
    errors.push({ field: 'rationale', message: 'Write a short rationale' });
  } else if (rationale.length > RATIONALE_MAX) {
    errors.push({ field: 'rationale', message: `Keep the rationale to ${RATIONALE_MAX} characters. It has ${rationale.length}` });
  }

  const tasks = baseline.tasks.map((t): TaskLine => {
    const proposed = t.id === forecast.task_id ? triage : t.hours_per_week + (added.get(t.id) ?? 0);
    return { id: t.id, baseline: t.hours_per_week, change: proposed - t.hours_per_week, proposed };
  });
  const proposedTotal = tasks.reduce((s, t) => s + t.proposed, 0);
  const reconciliation = proposedTotal + unallocated;

  return {
    released,
    allocated,
    unallocated,
    tasks,
    proposedTotal,
    reconciliation,
    reconciles: reconciliation === totalHours(baseline.tasks) && unallocated >= 0,
    valid: errors.length === 0,
    errors,
  };
}
