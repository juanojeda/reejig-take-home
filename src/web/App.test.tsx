// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { App } from './App.tsx';
import { getContext, openDb } from '../server/db.ts';

beforeEach(() => {
  const db = openDb(':memory:');
  const ctx = getContext(db);
  db.close();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(ctx), { status: 200 })));
});
afterEach(() => vi.unstubAllGlobals());

test('shows the baseline week with its assumptions and the knowledge-base skill gap', async () => {
  render(<App />);

  const rows = await screen.findAllByRole('row');
  const taskRow = (name: string) => rows.find((r) => r.textContent?.includes(name))!;

  for (const [task, role, hours] of [
    ['Triage incoming requests', 'Support Specialist', '72'],
    ['Resolve complex exceptions', 'Support Specialist', '36'],
    ['Maintain the knowledge base', 'Support Specialist', '12'],
    ['Coach the team', 'Team Lead', '24'],
    ['Review quality and escalations', 'Team Lead', '16'],
  ]) {
    const row = within(taskRow(task));
    expect(row.getByText(role)).toBeTruthy();
    expect(row.getByText(hours)).toBeTruthy();
  }
  expect(within(taskRow('Total')).getByText('160')).toBeTruthy();

  expect(within(taskRow('Maintain the knowledge base')).getByText(/Needs: knowledge-base writing · Coverage: unknown/)).toBeTruthy();
  for (const task of ['Triage incoming requests', 'Resolve complex exceptions', 'Coach the team', 'Review quality and escalations']) {
    expect(taskRow(task).textContent).not.toMatch(/Needs:/);
  }

  expect(screen.getByText(/planning input, not verified or measured/i)).toBeTruthy();
  expect(screen.getByText(/Internal planning estimate/)).toBeTruthy();
  expect(screen.getByText(/2027-01-08/)).toBeTruthy();
  expect(screen.getByText(/2027-01-11/)).toBeTruthy();
  expect(screen.getByText(/not piloted, not measured/i)).toBeTruthy();
  expect(screen.getByText(/fictional/i)).toBeTruthy();

  expect(document.body.textContent).not.toMatch(/saving|\$|headcount|recommend|AI estimate/i);
});
