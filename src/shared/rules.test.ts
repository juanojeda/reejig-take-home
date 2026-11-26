import sample from '../../data/team-capacity-sample.json' with { type: 'json' };
import { evaluateProposal, totalHours, type UncheckedDecisions } from './rules.ts';

const ref = {
  baseline: sample.baseline,
  forecast: { ...sample.opportunity, allowed_allocation_task_ids: sample.allowed_allocation_task_ids },
  users: [{ id: 'user-sam' }, { id: 'user-priya' }],
};

const decide = (triage: unknown, exceptions: unknown, knowledge: unknown) => ({
  triage_hours: triage,
  allocations: [
    { task_id: 'exceptions', hours: exceptions },
    { task_id: 'knowledge', hours: knowledge },
  ],
  owner_user_id: 'user-priya',
  rationale: 'Pilot first.',
});

test('the baseline week totals 160 hours', () => {
  expect(totalHours(sample.baseline.tasks)).toBe(160);
});

test("the brief's 24-hour example reconciles to 160", () => {
  const ex = sample.example_proposal;
  const r = evaluateProposal(
    {
      triage_hours: ex.proposed_triage_hours_per_week,
      allocations: ex.additional_allocations.map((a) => ({ task_id: a.task_id, hours: a.hours_per_week })),
      owner_user_id: 'user-sam',
      rationale: ex.rationale,
    },
    ref,
  );
  expect(r).toMatchObject({ released: 24, allocated: 20, unallocated: 4, proposedTotal: 156, reconciliation: 160, reconciles: true });
  expect(r.valid).toBe(true);
  expect(r.errors).toEqual([]);
  expect(r.tasks.map((t) => [t.id, t.baseline, t.change, t.proposed])).toEqual([
    ['triage', 72, -24, 48],
    ['exceptions', 36, 16, 52],
    ['knowledge', 12, 4, 16],
    ['coaching', 24, 0, 24],
    ['quality', 16, 0, 16],
  ]);
});

test('the 12-hour case: triage 60 with 20 allocated is over by 8, and the input is unchanged', () => {
  const d = decide(60, 16, 4);
  const before = structuredClone(d);
  const r = evaluateProposal(d, ref);
  expect(r).toMatchObject({ released: 12, allocated: 20, unallocated: -8, valid: false, reconciles: false });
  expect(r.errors).toEqual([
    { field: 'allocations', message: 'Allocated 20 hours, but the plan releases only 12. Over by 8 hours' },
  ]);
  expect(d).toEqual(before);
});

test('whole-number triage outside 0–72 says the range, either side', () => {
  for (const t of [-1, 73]) {
    expect(evaluateProposal(decide(t, 0, 0), ref).errors).toContainEqual({ field: 'triage_hours', message: 'Must be from 0 to 72' });
  }
});

test('an invalid triage value releases nothing, rather than all 72 hours', () => {
  const r = evaluateProposal(decide(null, 16, 4), ref);
  expect(r).toMatchObject({ released: 0, allocated: 20, unallocated: -20, valid: false });
  expect(r.errors.map((e) => e.field)).toEqual(['triage_hours', 'allocations']);
});

test('hours cannot be added to the forecast task, even if the forecast lists it as a destination', () => {
  const leaky = { ...ref, forecast: { ...ref.forecast, allowed_allocation_task_ids: ['triage', 'exceptions'] } };
  const r = evaluateProposal({ ...decide(48, 0, 0), allocations: [{ task_id: 'triage', hours: 4 }] }, leaky);
  expect(r.valid).toBe(false);
  expect(r.errors.map((e) => e.field)).toContain('allocations.triage');
  expect(r.allocated).toBe(0);
  expect(r.reconciliation).toBe(160);
});

test('missing allocations count as zero', () => {
  const r = evaluateProposal({ ...decide(48, 0, 0), allocations: [] }, ref);
  expect(r).toMatchObject({ released: 24, allocated: 0, unallocated: 24, reconciliation: 160, valid: true });
});

test('every whole-hour proposal: valid exactly when allocations fit, always reconciles, never mutates input', () => {
  let checked = 0;
  for (let t = 0; t <= 72; t++)
    for (let e = 0; e <= 72; e++)
      for (let k = 0; k <= 72; k++) {
        const d = decide(t, e, k);
        Object.freeze(d);
        d.allocations.forEach((a) => Object.freeze(a));
        Object.freeze(d.allocations);
        const r = evaluateProposal(d, ref);
        const fits = e + k <= 72 - t;
        if (r.valid !== fits) throw new Error(`valid=${r.valid} for t=${t} e=${e} k=${k}`);
        if (r.valid && r.proposedTotal + r.unallocated !== 160) throw new Error(`no reconcile t=${t} e=${e} k=${k}`);
        if (r.reconciles !== fits) throw new Error(`reconciles=${r.reconciles} for t=${t} e=${e} k=${k}`);
        if (d.triage_hours !== t || d.allocations[0].hours !== e || d.allocations[1].hours !== k)
          throw new Error('input changed');
        checked++;
      }
  expect(checked).toBe(73 ** 3);
});

test('a 500-character rationale is accepted once trimmed', () => {
  expect(evaluateProposal({ ...decide(48, 0, 0), rationale: `  ${'x'.repeat(500)}  ` }, ref).valid).toBe(true);
});

test.each([
  ['triage NaN', decide(NaN, 0, 0), 'triage_hours'],
  ['triage Infinity', decide(Infinity, 0, 0), 'triage_hours'],
  ['triage 1e309', decide(1e309, 0, 0), 'triage_hours'],
  ['triage -1', decide(-1, 0, 0), 'triage_hours'],
  ['triage 1.5', decide(1.5, 0, 0), 'triage_hours'],
  ['triage "12"', decide('12', 0, 0), 'triage_hours'],
  ['triage null', decide(null, 0, 0), 'triage_hours'],
  ['triage above 72', decide(73, 0, 0), 'triage_hours'],
  ['exceptions NaN', decide(48, NaN, 0), 'allocations.exceptions'],
  ['exceptions -1', decide(48, -1, 0), 'allocations.exceptions'],
  ['knowledge 1.5', decide(48, 0, 1.5), 'allocations.knowledge'],
  ['knowledge "12"', decide(48, 0, '12'), 'allocations.knowledge'],
  ['knowledge null', decide(48, 0, null), 'allocations.knowledge'],
  ['knowledge Infinity', decide(48, 0, Infinity), 'allocations.knowledge'],
  ['unknown destination', { ...decide(48, 0, 0), allocations: [{ task_id: 'coaching', hours: 4 }] }, 'allocations.coaching'],
  ['duplicate destination', { ...decide(48, 0, 0), allocations: [{ task_id: 'knowledge', hours: 1 }, { task_id: 'knowledge', hours: 1 }] }, 'allocations.knowledge'],
  ['allocations not a list', { ...decide(48, 0, 0), allocations: 'lots' }, 'allocations'],
  ['allocation not an object', { ...decide(48, 0, 0), allocations: [null] }, 'allocations'],
  ['unknown owner', { ...decide(48, 0, 0), owner_user_id: 'user-nobody' }, 'owner_user_id'],
  ['missing owner', { ...decide(48, 0, 0), owner_user_id: undefined }, 'owner_user_id'],
  ['empty rationale', { ...decide(48, 0, 0), rationale: '' }, 'rationale'],
  ['whitespace rationale', { ...decide(48, 0, 0), rationale: '   ' }, 'rationale'],
  ['overlong rationale', { ...decide(48, 0, 0), rationale: 'x'.repeat(501) }, 'rationale'],
  ['rationale not a string', { ...decide(48, 0, 0), rationale: 42 }, 'rationale'],
])('rejects %s', (_name, decisions, field) => {
  const r = evaluateProposal(decisions as UncheckedDecisions, ref);
  expect(r.valid).toBe(false);
  expect(r.errors.map((e) => e.field)).toContain(field);
});
