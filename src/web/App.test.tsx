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

  expect(await screen.findByRole('heading', { name: 'Customer Support capacity proposal' })).toBeTruthy();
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

  expect(within(taskRow('Maintain the knowledge base')).getByText(/Needs knowledge-base writing\. Coverage unknown\./)).toBeTruthy();
  for (const task of ['Triage incoming requests', 'Resolve complex exceptions', 'Coach the team', 'Review quality and escalations']) {
    expect(taskRow(task).textContent).not.toMatch(/Needs /);
  }

  const assumptions = screen.getByRole('region', { name: 'Assumptions' });
  const said = (assumptions.textContent ?? '').replace(/\s+/g, ' ');
  expect(within(assumptions).getByRole('heading', { name: 'Data' })).toBeTruthy();
  expect(said).toContain('Baseline: Team manager planning input, revision baseline-1, updated 2027-01-08. Not measured by telemetry.');
  expect(said).toContain('Forecast opportunity: Triage incoming requests from 72 to 48 hours/week. Not validated by a pilot.');
  expect(within(assumptions).getByRole('heading', { name: 'Skills needed' })).toBeTruthy();
  expect(said).toContain('Knowledge-base writing coverage is unknown.');
  expect(said).toContain('Note: Manager suspects stronger writing skills are needed; current coverage is unknown.');
  expect(screen.queryByText(/fictional/i)).toBeNull();

  expect(document.body.textContent).not.toMatch(/savings|\$\s?\d|headcount|recommend|AI estimate/i);
});

const rowOf = async (label: RegExp) => (await screen.findAllByRole('row')).find((r) => label.test(r.textContent ?? ''))!;
const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((c) => c.textContent);
const totalsCheck = () => screen.getByRole('region', { name: 'Totals check' });
// The value next to a line item in the Totals check panel.
const totalsItem = (label: RegExp) => {
  const row = within(totalsCheck()).getAllByRole('row').find((r) => label.test(r.textContent ?? ''));
  if (!row) throw new Error(`No "${label}" line in the Totals check panel`);
  return cells(row).at(-1);
};

test('planning the 24-hour example updates every total as the manager types', async () => {
  const user = userEvent.setup();
  render(<App />);

  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  expect((triage as HTMLInputElement).value).toBe('−24');
  expect(screen.queryByRole('button', { name: /Reset to forecast/ })).toBeNull();
  expect(screen.getByText('From forecast')).toBeTruthy();
  expect(screen.queryByText(/Forecast value|Differs from forecast/)).toBeNull();

  const exceptions = screen.getByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  const knowledge = screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' });
  expect([(exceptions as HTMLInputElement).value, (knowledge as HTMLInputElement).value]).toEqual(['+0', '+0']);
  await user.clear(exceptions);
  await user.type(exceptions, '16');
  await user.clear(knowledge);
  await user.type(knowledge, '4');

  const last = async (label: RegExp) => cells(await rowOf(label)).at(-1);
  const status = within(totalsCheck()).getByText('✓ Totals reconcile');
  expect(status.getAttribute('aria-live')).toBe('polite');
  expect(totalsCheck().getAttribute('aria-live')).toBeNull();
  expect(totalsItem(/^Released/)).toBe('24');
  expect(totalsItem(/^Allocated/)).toBe('20');
  expect(totalsItem(/^Unallocated/)).toBe('4');
  const table = screen.getByRole('table', { name: 'Proposal' });
  expect(within(table).queryByText(/Released|Allocated hours|Unallocated|Check:/)).toBeNull();

  // Every row shows baseline, change and proposed.
  const triageRow = cells(await rowOf(/^Triage incoming requests/));
  expect([triageRow[2], triageRow.at(-1)]).toEqual(['72', '48']);
  expect([cells(await rowOf(/^Resolve complex exceptions/))[2], await last(/^Resolve complex exceptions/)]).toEqual(['36', '52']);
  expect((exceptions as HTMLInputElement).value).toBe('+16');
  expect([cells(await rowOf(/^Maintain the knowledge base/))[2], await last(/^Maintain the knowledge base/)]).toEqual(['12', '16']);
  expect((knowledge as HTMLInputElement).value).toBe('+4');
  expect(cells(await rowOf(/^Coach the team/)).slice(2)).toEqual(['24', '0', '24']);
  expect(cells(await rowOf(/^Review quality/)).slice(2)).toEqual(['16', '0', '16']);

  await user.clear(triage);
  await user.type(triage, '22');
  expect(screen.getByRole('button', { name: 'Reset to forecast (−24)' })).toBeTruthy();
  expect(screen.queryByText('From forecast')).toBeNull();
  expect(totalsItem(/^Released/)).toBe('22');
});

test('an emptied field shows a required error', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.clear(await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' }));
  expect(screen.getByText('Required')).toBeTruthy();
});

test('shows a loading state, then starts from the forecast with nothing saved', async () => {
  render(<App />);
  expect(screen.getByLabelText('Loading')).toBeTruthy();
  expect(screen.queryByRole('textbox')).toBeNull();

  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  expect((triage as HTMLInputElement).value).toBe('−24');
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
  await user.selectOptions(screen.getByRole('combobox', { name: /^Accountable owner/ }), 'Priya Nair, Team Lead');
  await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), 'Pilot first.');
  await user.click(screen.getByRole('button', { name: 'Save draft' }));

  expect(await screen.findByText('Draft, not approved')).toBeTruthy();
  expect(screen.getByText(/Last saved/)).toBeTruthy();
  expect(screen.getByText(/Author: Sam Okafor/)).toBeTruthy();
  expect(screen.getByText(/Owner: Priya Nair/)).toBeTruthy();
  expect(screen.queryByText('Not saved yet')).toBeNull();
  expect(screen.queryByText(/Unsaved changes/)).toBeNull();

  await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), ' Then review.');
  expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  await vi.waitFor(() => expect(screen.queryByText(/Unsaved changes/)).toBeNull());

  unmount();
  render(<App />);
  const reopened = await screen.findByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  expect((reopened as HTMLInputElement).value).toBe('+16');
  expect((screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' }) as HTMLInputElement).value).toBe('+4');
  expect((screen.getByRole('textbox', { name: 'Reduced hours: Triage incoming requests' }) as HTMLInputElement).value).toBe('−24');
  expect((screen.getByRole('combobox', { name: /^Accountable owner/ }) as HTMLSelectElement).value).toBe('user-priya');
  expect((screen.getByRole('textbox', { name: /^Rationale/ }) as HTMLTextAreaElement).value).toBe('Pilot first. Then review.');
  expect(screen.getByText('Draft, not approved')).toBeTruthy();
});

async function fillValidDraft(user: ReturnType<typeof userEvent.setup>) {
  const exceptions = await screen.findByRole('textbox', { name: 'Added hours: Resolve complex exceptions' });
  await user.clear(exceptions);
  await user.type(exceptions, '16');
  const knowledge = screen.getByRole('textbox', { name: 'Added hours: Maintain the knowledge base' });
  await user.clear(knowledge);
  await user.type(knowledge, '4');
  await user.selectOptions(screen.getByRole('combobox', { name: /^Accountable owner/ }), 'Priya Nair, Team Lead');
  await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), 'Pilot first.');
  return { exceptions, knowledge };
}

test('the 12-hour case keeps the values, shows the exact overage and blocks save until the manager fixes it', async () => {
  const user = userEvent.setup();
  render(<App />);
  const { exceptions, knowledge } = await fillValidDraft(user);
  const save = screen.getByRole('button', { name: 'Save draft' });
  expect((save as HTMLButtonElement).disabled).toBe(false);

  const triage = screen.getByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  await user.clear(triage);
  await user.type(triage, '12');

  expect((exceptions as HTMLInputElement).value).toBe('+16');
  expect((knowledge as HTMLInputElement).value).toBe('+4');
  expect(exceptions.getAttribute('aria-invalid')).toBe('true');
  expect(knowledge.getAttribute('aria-invalid')).toBe('true');
  expect(triage.getAttribute('aria-invalid')).toBe('true');
  expect((save as HTMLButtonElement).disabled).toBe(false);
  expect(within(totalsCheck()).getByText("✗ Totals don't reconcile")).toBeTruthy();
  expect(totalsItem(/^Released/)).toBe('12');
  expect(totalsItem(/^Allocated/)).toBe('20');
  expect(totalsItem(/^Over-allocated by/)).toBe('8');
  expect(within(totalsCheck()).queryByText(/^Unallocated/)).toBeNull();
  expect(screen.queryByText(/Can't save yet/)).toBeNull();

  // Pressing Save sends nothing and says what to do.
  await user.click(save);
  expect(screen.getByText('Not saved. Fix the highlighted fields and try again.')).toBeTruthy();
  expect(screen.getByText('Not saved yet')).toBeTruthy();

  // The manager fixes it by hand: lower exceptions to 8. The alert goes.
  await user.clear(exceptions);
  await user.type(exceptions, '8');
  expect(exceptions.getAttribute('aria-invalid')).not.toBe('true');
  expect(screen.queryByText('Not saved. Fix the highlighted fields and try again.')).toBeNull();

  // Breaking it again does not bring the alert back without another Save.
  await user.clear(exceptions);
  await user.type(exceptions, '9');
  expect(exceptions.getAttribute('aria-invalid')).toBe('true');
  expect(screen.queryByText('Not saved. Fix the highlighted fields and try again.')).toBeNull();
});

test('owner and rationale errors show on their fields once touched', async () => {
  const user = userEvent.setup();
  render(<App />);
  // Text of the elements a field points to with aria-describedby (description and error).
  const described = (el: HTMLElement) =>
    (el.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ');

  const rationale = await screen.findByRole('textbox', { name: /^Rationale/ });
  expect(rationale.getAttribute('aria-invalid')).not.toBe('true');
  await user.type(rationale, ' ');
  await user.tab();
  expect(rationale.getAttribute('aria-invalid')).toBe('true');
  expect(described(rationale)).toContain('Write a short rationale');

  await user.click(rationale);
  await user.paste('x'.repeat(501));
  expect(described(rationale)).toContain('Keep the rationale to 500 characters. It has 501');

  const owner = screen.getByRole('combobox', { name: /^Accountable owner/ });
  expect(owner.getAttribute('aria-invalid')).not.toBe('true');
  await user.click(owner);
  await user.tab();
  expect(owner.getAttribute('aria-invalid')).toBe('true');
  expect(described(owner)).toContain('Choose an accountable owner');
});

test('field errors from a 422 show on the matching fields', async () => {
  const user = userEvent.setup();
  render(<App />);
  await fillValidDraft(user);

  const toServer = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    init?.method === 'PUT'
      ? new Response(JSON.stringify({ errors: [{ field: 'owner_user_id', message: 'That person has left the team' }] }), {
          status: 422,
        })
      : toServer(url, init),
  );
  await user.click(screen.getByRole('button', { name: 'Save draft' }));

  expect(await screen.findByText('That person has left the team')).toBeTruthy();
  expect(screen.getByRole('combobox', { name: /^Accountable owner/ }).getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText(/Not saved. Fix the highlighted fields/)).toBeTruthy();
  expect(screen.getByText('Not saved yet')).toBeTruthy();

  // Changing the field clears the server's error for it.
  await user.selectOptions(screen.getByRole('combobox', { name: /^Accountable owner/ }), 'Jordan Lee, Head of Customer Operations');
  expect(screen.queryByText('That person has left the team')).toBeNull();
});

test('a 422 with no field errors is treated as a failed save', async () => {
  const user = userEvent.setup();
  render(<App />);
  await fillValidDraft(user);
  const toServer = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    init?.method === 'PUT' ? new Response('{}', { status: 422 }) : toServer(url, init),
  );
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  expect(await screen.findByText(/Not saved. Your changes are still here/)).toBeTruthy();
});

// Make every PUT fail in the given way until `recover()` is called; reads still reach the real API.
function failSaves(how: 'server error' | 'network error') {
  const toServer = globalThis.fetch;
  let failing = true;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (failing && init?.method === 'PUT') {
      if (how === 'network error') throw new TypeError('Failed to fetch');
      return new Response('{"error":"boom"}', { status: 500 });
    }
    return toServer(url, init);
  });
  return { recover: () => (failing = false) };
}

test.each(['server error', 'network error'] as const)(
  'a %s on save keeps the edits, says so, leaves the last-saved time alone, and lets the manager retry',
  async (how) => {
    const user = userEvent.setup();
    render(<App />);
    await fillValidDraft(user);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    const savedAt = (el: HTMLElement) => el.textContent?.match(/Last saved (.+?)\.(?:\s|$)/)?.[1].trim();
    const lastSaved = savedAt(await screen.findByText(/Last saved/));
    expect(lastSaved).toBeTruthy();

    await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), ' Then review.');
    const { recover } = failSaves(how);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(await screen.findByText('Not saved. Your changes are still here. Try again.')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: /^Rationale/ }) as HTMLTextAreaElement).value).toBe('Pilot first. Then review.');
    expect((screen.getByRole('textbox', { name: 'Added hours: Resolve complex exceptions' }) as HTMLInputElement).value).toBe('+16');
    expect(savedAt(screen.getByText(/Last saved/))).toBe(lastSaved);
    expect(screen.getByText(/Unsaved changes/)).toBeTruthy();
    const save = screen.getByRole('button', { name: 'Save draft' }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);

    recover();
    await user.click(save);
    await vi.waitFor(() => expect(screen.queryByText(/Unsaved changes/)).toBeNull());
    expect(screen.queryByText('Not saved. Your changes are still here. Try again.')).toBeNull();
  },
);

test('leaving the page warns only while there are unsaved changes', async () => {
  const user = userEvent.setup();
  render(<App />);
  const leave = () => {
    const e = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };

  await screen.findByRole('textbox', { name: /^Rationale/ });
  expect(leave()).toBe(false);

  await fillValidDraft(user);
  expect(leave()).toBe(true);

  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  await screen.findByText('Draft, not approved');
  await vi.waitFor(() => expect(leave()).toBe(false));
});

test('the forecast opportunity panel explains the starting point before the proposal', async () => {
  render(<App />);
  const panel = await screen.findByRole('region', { name: 'Forecast opportunity' });
  const text = panel.textContent ?? '';

  expect(text).toContain('Internal planning estimate, 2027-01-11');
  expect(text).not.toContain('AI-assisted');
  expect(within(panel).getAllByText(/^(Opportunity|Verification|Next steps)$/).map((h) => h.textContent)).toEqual([
    'Opportunity',
    'Verification',
    'Next steps',
  ]);
  expect(text).not.toMatch(/72 → 48/);
  expect(within(panel).queryByText(/^(Task|Outcome)$/)).toBeNull();
  expect(text).toContain('Not piloted. Not measured.');
  expect(text).not.toContain('Based on planning assumptions');
  expect(text).toContain('Spending 48 instead of 72 hours/week on Triage incoming requests would release 24 hours/week.');
  expect(within(panel).getByText('Resolve complex exceptions')).toBeTruthy();
  expect(within(panel).getByText(/Maintain the knowledge base/).closest('li')?.textContent).toMatch(/Needs knowledge-base writing\. Coverage unknown\./);
  expect(text).toContain('You can allocate released hours to:');
  expect(text).toContain('In the proposal below, you can cut time on Triage incoming requests by any amount from 0 to 72 hours/week.');
  expect(text).not.toMatch(/AI forecast|savings|recommend/i);

  expect(within(panel).queryByRole('textbox')).toBeNull();
  expect(within(panel).queryByRole('button')).toBeNull();
  const table = screen.getByRole('table', { name: 'Proposal' });
  expect(panel.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  // The Assumptions block keeps its forecast line.
  expect(within(screen.getByRole('region', { name: 'Assumptions' })).getByText(/Forecast opportunity:/)).toBeTruthy();
});

test('reset to forecast restores the forecast value and the totals', async () => {
  const user = userEvent.setup();
  render(<App />);
  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  await user.clear(triage);
  await user.type(triage, '12');
  expect(totalsItem(/^Released/)).toBe('12');

  await user.click(screen.getByRole('button', { name: 'Reset to forecast (−24)' }));
  expect((triage as HTMLInputElement).value).toBe('−24');
  expect(document.activeElement).toBe(triage);
  expect(totalsItem(/^Released/)).toBe('24');
  expect(screen.queryByRole('button', { name: /Reset to forecast/ })).toBeNull();
  expect(screen.getByText('From forecast')).toBeTruthy();
});

test('a server error on the allocations as a whole shows in the not-saved alert', async () => {
  const user = userEvent.setup();
  render(<App />);
  await fillValidDraft(user);
  const toServer = globalThis.fetch;
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    init?.method === 'PUT'
      ? new Response(JSON.stringify({ errors: [{ field: 'allocations', message: 'Allocations changed on the server' }] }), {
          status: 422,
        })
      : toServer(url, init),
  );
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  const alert = await screen.findByText(/Not saved. Fix the highlighted fields/);
  expect(alert.textContent).toContain('Allocations changed on the server');
});

test('the triage change takes the size of the reduction, 0 to 72', async () => {
  const user = userEvent.setup();
  render(<App />);
  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  expect(within(await rowOf(/^Triage incoming requests/)).getByText('From forecast')).toBeTruthy();

  await user.clear(triage);
  await user.type(triage, '12');
  expect((triage as HTMLInputElement).value).toBe('−12');
  expect(cells(await rowOf(/^Triage incoming requests/)).at(-1)).toBe('60');
  expect(totalsItem(/^Released/)).toBe('12');

  await user.clear(triage);
  await user.type(triage, '73');
  expect(triage.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getAllByText('Must be from 0 to 72').length).toBeGreaterThan(0);
});

test('a saved triage change reopens as the same reduction', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App />);
  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  await user.clear(triage);
  await user.type(triage, '12');
  await user.selectOptions(screen.getByRole('combobox', { name: /^Accountable owner/ }), 'Priya Nair, Team Lead');
  await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), 'Cautious plan.');
  await user.click(screen.getByRole('button', { name: 'Save draft' }));
  await screen.findByText('Draft, not approved');

  unmount();
  render(<App />);
  const reopened = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  expect((reopened as HTMLInputElement).value).toBe('−12');
  expect(cells(await rowOf(/^Triage incoming requests/)).at(-1)).toBe('60');
});

test('arrow keys on the triage change move the signed value: up is −23, down is −25', async () => {
  const user = userEvent.setup();
  render(<App />);
  const triage = await screen.findByRole('textbox', { name: 'Reduced hours: Triage incoming requests' });
  await user.click(triage);
  await user.keyboard('{ArrowUp}');
  expect((triage as HTMLInputElement).value).toBe('−23');
  expect(cells(await rowOf(/^Triage incoming requests/)).at(-1)).toBe('49');
  await user.keyboard('{ArrowDown}{ArrowDown}');
  expect((triage as HTMLInputElement).value).toBe('−25');

  // Bounded by the brief's range: no reduction below 0 by arrowing up.
  await user.clear(triage);
  await user.type(triage, '0');
  await user.keyboard('{ArrowUp}');
  expect((triage as HTMLInputElement).value).toBe('−0');

  await user.clear(triage);
  await user.type(triage, '72');
  await user.keyboard('{ArrowDown}');
  expect((triage as HTMLInputElement).value).toBe('−72');

  // From an out-of-range typed value, one step brings it back inside the range.
  await user.clear(triage);
  await user.type(triage, '80');
  await user.keyboard('{ArrowUp}');
  expect((triage as HTMLInputElement).value).toBe('−72');
});

test('verification follows the measured-outcomes data', async () => {
  db.prepare("UPDATE reference SET data = json_set(data, '$.measured_outcomes', json('{\"triage_hours\":50}')) WHERE kind = 'forecast'").run();
  render(<App />);
  const panel = await screen.findByRole('region', { name: 'Forecast opportunity' });
  expect(panel.textContent).toContain('Not piloted. Measured.');
});

test('the forecast panel marks values from the data, including task names', async () => {
  render(<App />);
  const panel = await screen.findByRole('region', { name: 'Forecast opportunity' });
  const values = [...panel.querySelectorAll('[data-value]')].map((el) => el.textContent);
  expect(values).toEqual(
    expect.arrayContaining([
      'Triage incoming requests',
      '72',
      '48',
      '24',
      'Resolve complex exceptions',
      'Maintain the knowledge base',
      'knowledge-base writing',
      'unknown',
    ]),
  );
  // Fixed wording is not marked.
  expect(values).not.toContain('You can allocate released hours to:');
  expect(values).not.toContain('0');
});

test('the Assumptions data lines mark values from the data', async () => {
  render(<App />);
  const assumptions = await screen.findByRole('region', { name: 'Assumptions' });
  const values = [...assumptions.querySelectorAll('[data-value]')].map((el) => el.textContent);
  expect(values).toEqual(['Team manager planning input', 'baseline-1', '2027-01-08', 'Triage incoming requests', '72', '48']);
});

test('the rationale counter shows characters used out of the limit', async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByText(/0\/500 characters/)).toBeTruthy();
  await user.type(screen.getByRole('textbox', { name: /^Rationale/ }), 'Pilot');
  expect(screen.getByText(/5\/500 characters/)).toBeTruthy();
});

test('owner and rationale are labelled (required), with no asterisk', async () => {
  render(<App />);
  const owner = await screen.findByRole('combobox', { name: /^Accountable owner/ });
  const rationale = screen.getByRole('textbox', { name: /^Rationale/ });
  expect(owner.hasAttribute('required')).toBe(true);
  expect(rationale.hasAttribute('required')).toBe(true);
  expect(screen.getAllByText('(required)')).toHaveLength(2);
  expect(screen.queryByText('*')).toBeNull();
  // Nothing is marked invalid before the manager does anything.
  expect(owner.getAttribute('aria-invalid')).not.toBe('true');
});

test('Save on an untouched form sends nothing, shows every error and focuses the first one', async () => {
  const user = userEvent.setup();
  render(<App />);
  const save = await screen.findByRole('button', { name: 'Save draft' });
  expect((save as HTMLButtonElement).disabled).toBe(false);

  const sent = vi.fn();
  const toServer = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') sent();
    return toServer(url, init);
  });
  await user.click(save);

  expect(sent).not.toHaveBeenCalled();
  expect(screen.getByText('Not saved. Fix the highlighted fields and try again.')).toBeTruthy();
  const owner = screen.getByRole('combobox', { name: /^Accountable owner/ });
  const rationale = screen.getByRole('textbox', { name: /^Rationale/ });
  expect(owner.getAttribute('aria-invalid')).toBe('true');
  expect(rationale.getAttribute('aria-invalid')).toBe('true');
  expect(document.activeElement).toBe(owner);
});
