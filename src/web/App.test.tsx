// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { App } from './App.tsx';
import { createApp } from '../server/app.ts';
import { openDb } from '../server/db.ts';

// fetch is stubbed at the network edge and routed to the real API on an in-memory database.
let db: DatabaseSync;
let server: Server;
const realFetch = globalThis.fetch;

beforeEach(async () => {
  db = openDb(':memory:');
  server = createApp(db).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://localhost:${(server.address() as AddressInfo).port}`;
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => realFetch(base + url, init));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await new Promise((r) => server.close(r));
  db.close();
});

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
    expect(row.getAllByText(hours).length).toBeGreaterThan(0);
  }
  expect(within(taskRow('Total')).getAllByText('160').length).toBeGreaterThan(0);

  expect(within(taskRow('Maintain the knowledge base')).getByText(/Needs: knowledge-base writing · Coverage: unknown/)).toBeTruthy();
  for (const task of ['Triage incoming requests', 'Resolve complex exceptions', 'Coach the team', 'Review quality and escalations']) {
    expect(taskRow(task).textContent).not.toMatch(/Needs:/);
  }

  expect(screen.getByText(/planning input, not verified or measured/i)).toBeTruthy();
  expect(screen.getByText(/Internal planning estimate/)).toBeTruthy();
  expect(screen.getByText(/2027-01-08/)).toBeTruthy();
  expect(screen.getByText(/2027-01-11/)).toBeTruthy();
  expect(screen.getByText(/not piloted, not measured/i)).toBeTruthy();
  expect(screen.getAllByText(/fictional/i).length).toBeGreaterThan(0);

  expect(document.body.textContent).not.toMatch(/savings|\$\s?\d|headcount|recommend|AI estimate/i);
});

const rowOf = async (label: RegExp) => (await screen.findAllByRole('row')).find((r) => label.test(r.textContent ?? ''))!;
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((c) => c.textContent);

test('planning the 24-hour example updates every total as the manager types', async () => {
  const user = userEvent.setup();
  render(<App />);

  const triage = await screen.findByRole('textbox', { name: 'Proposed triage hours' });
  expect((triage as HTMLInputElement).value).toBe('48');
  expect(screen.getByText('Forecast value')).toBeTruthy();

  const exceptions = screen.getByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  const knowledge = screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' });
  expect([(exceptions as HTMLInputElement).value, (knowledge as HTMLInputElement).value]).toEqual(['+0', '+0']);
  await user.clear(exceptions);
  await user.type(exceptions, '16');
  await user.clear(knowledge);
  await user.type(knowledge, '4');

  const last = async (label: RegExp) => cells(await rowOf(label)).at(-1);
  expect(await last(/^Released/)).toBe('24');
  expect(await last(/^Allocated/)).toBe('20');
  expect(await last(/^Unallocated/)).toBe('4');
  expect((await rowOf(/^Check/)).textContent).toMatch(/156 proposed \+ 4 unallocated = 160 ✓/);

  // Every row shows baseline, change and proposed.
  expect(cells(await rowOf(/^Triage incoming requests/)).slice(2, 4)).toEqual(['72', '−24']);
  expect([cells(await rowOf(/^Resolve complex exceptions/))[2], await last(/^Resolve complex exceptions/)]).toEqual(['36', '52']);
  expect((exceptions as HTMLInputElement).value).toBe('+16');
  expect([cells(await rowOf(/^Maintain the knowledge base/))[2], await last(/^Maintain the knowledge base/)]).toEqual(['12', '16']);
  expect((knowledge as HTMLInputElement).value).toBe('+4');
  expect(cells(await rowOf(/^Coach the team/)).slice(2)).toEqual(['24', '0', '24']);
  expect(cells(await rowOf(/^Review quality/)).slice(2)).toEqual(['16', '0', '16']);

  await user.clear(triage);
  await user.type(triage, '50');
  expect(screen.getByText('Differs from forecast (48)')).toBeTruthy();
  expect(await last(/^Released/)).toBe('22');
});

test('an emptied field shows a required error', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.clear(await screen.findByRole('textbox', { name: 'Proposed triage hours' }));
  expect(screen.getByText('Required')).toBeTruthy();
});

test('shows a loading state, then starts from the forecast with nothing saved', async () => {
  render(<App />);
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();

  const triage = await screen.findByRole('textbox', { name: 'Proposed triage hours' });
  expect((triage as HTMLInputElement).value).toBe('48');
  expect(screen.getByText('Not saved yet')).toBeTruthy();
});

test('saving a draft records it, and reopening the app loads it back', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);

  const exceptions = await screen.findByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  await user.clear(exceptions);
  await user.type(exceptions, '16');
  const knowledge = screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' });
  await user.clear(knowledge);
  await user.type(knowledge, '4');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Accountable owner' }), 'Priya Nair — Team Lead');
  await user.type(screen.getByRole('textbox', { name: 'Rationale' }), 'Pilot first.');
  await user.click(screen.getByRole('button', { name: 'Save draft' }));

  expect(await screen.findByText('Draft — not approved')).toBeTruthy();
  expect(screen.getByText(/Last saved/)).toBeTruthy();
  expect(screen.getByText(/Author: Sam Okafor/)).toBeTruthy();
  expect(screen.getByText(/Owner: Priya Nair/)).toBeTruthy();
  expect(screen.queryByText('Not saved yet')).toBeNull();
  expect(screen.queryByText(/Unsaved changes/)).toBeNull();

  await user.type(screen.getByRole('textbox', { name: 'Rationale' }), ' Then review.');
  expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  await vi.waitFor(() => expect(screen.queryByText(/Unsaved changes/)).toBeNull());

  unmount();
  render(<App />);
  const reopened = await screen.findByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  expect((reopened as HTMLInputElement).value).toBe('+16');
  expect((screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' }) as HTMLInputElement).value).toBe('+4');
  expect((screen.getByRole('textbox', { name: 'Proposed triage hours' }) as HTMLInputElement).value).toBe('48');
  expect((screen.getByRole('combobox', { name: 'Accountable owner' }) as HTMLSelectElement).value).toBe('user-priya');
  expect((screen.getByRole('textbox', { name: 'Rationale' }) as HTMLTextAreaElement).value).toBe('Pilot first. Then review.');
  expect(screen.getByText('Draft — not approved')).toBeTruthy();
});
