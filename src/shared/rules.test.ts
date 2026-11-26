import sample from '../../data/team-capacity-sample.json' with { type: 'json' };
import { totalHours } from './rules.ts';

test('the baseline week totals 160 hours', () => {
  expect(totalHours(sample.baseline.tasks)).toBe(160);
});
