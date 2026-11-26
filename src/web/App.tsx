import {
  Alert,
  Box,
  Button,
  Container,
  Group,
  List,
  Loader,
  MantineProvider,
  NativeSelect,
  NumberInput,
  Paper,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import type { Context, Proposal, ProposalDecisions, Skill } from '../shared/context.ts';
import { evaluateProposal, RATIONALE_MAX, totalHours, type FieldError, type ProposalResult } from '../shared/rules.ts';

export function App() {
  return (
    <MantineProvider>
      <Container size="md" py="xl">
        <ProposalScreen />
      </Container>
    </MantineProvider>
  );
}

function ProposalScreen() {
  const [loaded, setLoaded] = useState<{ ctx: Context; saved: Proposal | null } | null>(null);
  const [failed, setFailed] = useState(false);

  // Editing waits until both the reference data and any saved draft have arrived.
  useEffect(() => {
    Promise.all([
      fetch('/api/context').then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Context>;
      }),
      fetch('/api/proposal').then((r) => {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Proposal>;
      }),
    ])
      .then(([ctx, saved]) => setLoaded({ ctx, saved }))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <Alert color="red">Could not load the team's baseline or saved draft. Refresh to try again.</Alert>;
  if (!loaded) return <Loader aria-label="Loading" />;
  return <Planner ctx={loaded.ctx} initial={loaded.saved} />;
}

// Mantine NumberInput gives '' when cleared; anything that isn't a number is "empty".
type HoursInput = number | string;
const isEmpty = (v: HoursInput): v is string => typeof v !== 'number';

function Planner({ ctx, initial }: { ctx: Context; initial: Proposal | null }) {
  const { baseline, forecast, skills, users, currentUser } = ctx;
  const destinations = forecast.allowed_allocation_task_ids;
  const [saved, setSaved] = useState(initial);
  const [triage, setTriage] = useState<HoursInput>(initial?.triage_hours ?? forecast.proposed_hours_per_week);
  const [added, setAdded] = useState<Record<string, HoursInput>>(() =>
    Object.fromEntries(
      destinations.map((id) => [id, initial?.allocations.find((a) => a.task_id === id)?.hours ?? 0]),
    ),
  );
  const [owner, setOwner] = useState(initial?.owner_user_id ?? '');
  const [rationale, setRationale] = useState(initial?.rationale ?? '');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Field errors from a 422. Each one clears when the manager edits that field.
  const [serverErrors, setServerErrors] = useState<FieldError[]>([]);
  // Owner and rationale errors wait until the field has been visited.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  // Save stays enabled. Pressing it on an invalid proposal shows every error and focuses the first.
  const [blockedAttempt, setBlockedAttempt] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusRequest) root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [focusRequest]);
  const touch = (field: string) => setTouched((prev) => new Set(prev).add(field));
  const triageInput = useRef<HTMLInputElement>(null);
  const setTriageHours = (v: HoursInput) => {
    setTriage(v);
    clearServerErrors('triage_hours', 'allocations');
  };
  const clearServerErrors = (...fields: string[]) => setServerErrors((prev) => prev.filter((e) => !fields.includes(e.field)));

  const decisions = {
    triage_hours: isEmpty(triage) ? null : triage,
    allocations: destinations.map((id) => ({ task_id: id, hours: isEmpty(added[id]) ? null : added[id] })),
    owner_user_id: owner,
    rationale,
  };
  const result = evaluateProposal(decisions, ctx);
  // Compare what's on screen with what was last saved, in the same shape.
  const comparable = (d: { triage_hours: unknown; allocations: { task_id: string; hours: unknown }[]; owner_user_id: string; rationale: string }) =>
    JSON.stringify([
      d.triage_hours,
      destinations.map((id) => d.allocations.find((a) => a.task_id === id)?.hours ?? 0),
      d.owner_user_id,
      d.rationale.trim(),
    ]);
  // What's stored: the saved draft, or (before the first save) the starting values.
  const [start] = useState(() => comparable(decisions));
  const dirty = comparable(decisions) !== (saved ? comparable(saved) : start);
  // The label only makes sense next to a saved draft; before the first save the status already reads "Not saved yet".
  const showUnsavedLabel = saved !== null && dirty;

  // Native leave-page warning while there are unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  // The blocked-save alert clears once the proposal is valid and stays away until the next Save.
  useEffect(() => {
    if (result.valid) setBlockedAttempt(false);
  }, [result.valid]);
  const userName = (id: string) => users.find((u) => u.id === id)?.name ?? id;
  const author = users.find((u) => u.id === (saved?.author_user_id ?? currentUser.id)) ?? currentUser;
  const per = `hours/${ctx.team.period}`;

  async function save() {
    if (!result.valid) {
      setTouched((prev) => new Set(prev).add('owner_user_id').add('rationale'));
      setSaveFailed(false);
      setBlockedAttempt(true);
      setFocusRequest((n) => n + 1);
      return;
    }
    setBlockedAttempt(false);
    setSaving(true);
    setSaveFailed(false);
    setServerErrors([]);
    // The guard above returns unless the rules pass, so the decisions are well-typed here.
    const body: ProposalDecisions = {
      ...(decisions as Omit<ProposalDecisions, 'baseline_id' | 'forecast_id'>),
      baseline_id: baseline.id,
      forecast_id: forecast.id,
    };
    try {
      const res = await fetch('/api/proposal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.status === 422) {
        const { errors } = await res.json();
        if (!Array.isArray(errors) || errors.length === 0) throw new Error('422 without field errors');
        setServerErrors(errors);
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSaved(await res.json());
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }
  const messageFor = (field: string) =>
    result.errors.find((e) => e.field === field)?.message ?? serverErrors.find((e) => e.field === field)?.message;
  const overAllocated = [...result.errors, ...serverErrors].some((e) => e.field === 'allocations');
  // Empty fields get "Required" before any rule message. When allocations exceed released
  // hours, triage and every allocation field are highlighted (the Totals check panel explains why).
  const hoursError = (field: string, value: HoursInput) =>
    isEmpty(value) ? 'Required' : (messageFor(field) ?? (overAllocated ? true : undefined));
  const decisionError = (field: string) =>
    touched.has(field) || serverErrors.some((e) => e.field === field) ? messageFor(field) : undefined;
  // A server error on the allocations as a whole has no field of its own, so it goes in the alert.
  const shownFields = ['triage_hours', 'owner_user_id', 'rationale', ...destinations.map((id) => `allocations.${id}`)];
  const otherServerErrors = serverErrors.filter((e) => !shownFields.includes(e.field));

  const roleName = (id: string) => baseline.roles.find((r) => r.id === id)?.name ?? id;
  const task = (id: string) => baseline.tasks.find((t) => t.id === id)!;
  const baselineTriage = task(forecast.task_id).hours_per_week;
  const taskName = (id: string) => task(id).name;
  const skillFor = (taskId: string) => skills.find((s) => s.task_id === taskId);
  const baselineTotal = totalHours(baseline.tasks);

  return (
    <Stack ref={root}>
      <Title order={2}>{ctx.team.name} capacity proposal</Title>
      <Text size="sm" c="dimmed">
        Signed in as {currentUser.name}, {currentUser.title}
      </Text>

      <ForecastPanel ctx={ctx} per={per} />

      <Table withTableBorder aria-label="Proposal">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Task</Table.Th>
            <Table.Th>Role</Table.Th>
            <Table.Th ta="right">Baseline</Table.Th>
            <Table.Th ta="right">Change</Table.Th>
            <Table.Th ta="right">Proposed</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {result.tasks.map((line) => {
            const skill = skillFor(line.id);
            const isTriage = line.id === forecast.task_id;
            const isDestination = destinations.includes(line.id);
            return (
              <Table.Tr key={line.id}>
                <Table.Td>
                  {taskName(line.id)}
                  {skill && (
                    <Text size="xs" c="orange.8">
                      {skillNote(skill)}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{roleName(task(line.id).role_id)}</Table.Td>
                <Table.Td ta="right">{line.baseline}</Table.Td>
                <Table.Td ta="right">
                  {isDestination ? (
                    <HoursField
                      label={`Added hours: ${taskName(line.id)}`}
                      value={added[line.id]}
                      onChange={(v) => {
                        setAdded((prev) => ({ ...prev, [line.id]: v }));
                        clearServerErrors(`allocations.${line.id}`, 'allocations');
                      }}
                      error={hoursError(`allocations.${line.id}`, added[line.id])}
                      prefix="+"
                    />
                  ) : isTriage ? (
                    <>
                      {/* The manager types the size of the reduction; the minus is fixed (triage stays 0–72). */}
                      <HoursField
                        label={`Reduced hours: ${taskName(line.id)}`}
                        value={isEmpty(triage) ? '' : baselineTriage - triage}
                        onChange={(v) => setTriageHours(isEmpty(v) ? v : baselineTriage - v)}
                        onKeyDown={(e) => {
                          // The field shows a negative number, so arrow up should move toward 0 (−24 → −23).
                          // Stepping stays within the brief's range; typed values are never adjusted.
                          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                          e.preventDefault();
                          const reduction = (isEmpty(triage) ? 0 : baselineTriage - triage) + (e.key === 'ArrowUp' ? -1 : 1);
                          setTriageHours(baselineTriage - Math.min(baselineTriage, Math.max(0, reduction)));
                        }}
                        inputRef={triageInput}
                        error={hoursError('triage_hours', triage)}
                        prefix="−"
                      />
                      {/* One fixed-height slot, so the table doesn't jump. The reset button only shows when
                          triage differs, so it also marks the value as the manager's own call. */}
                      <Box h={22} display="flex" style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                        {triage === forecast.proposed_hours_per_week ? (
                          <Text size="xs" c="dimmed" lh={1}>
                            From forecast
                          </Text>
                        ) : (
                          <Button
                            variant="subtle"
                            size="compact-xs"
                            onClick={() => {
                              setTriageHours(forecast.proposed_hours_per_week);
                              // The button disappears once triage matches; keep keyboard focus on the field.
                              triageInput.current?.focus();
                            }}
                          >
                            Reset to forecast ({signed(forecast.proposed_hours_per_week - baselineTriage)})
                          </Button>
                        )}
                      </Box>
                    </>
                  ) : (
                    signed(line.change)
                  )}
                </Table.Td>
                <Table.Td ta="right">{line.proposed}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
        <Table.Tfoot>
          <Table.Tr fw={700}>
            <Table.Td>Total</Table.Td>
            <Table.Td />
            <Table.Td ta="right">{baselineTotal}</Table.Td>
            <Table.Td ta="right">{signed(result.proposedTotal - baselineTotal)}</Table.Td>
            <Table.Td ta="right">{result.proposedTotal}</Table.Td>
          </Table.Tr>
        </Table.Tfoot>
      </Table>

      <TotalsCheck result={result} per={per} />

      <Paper withBorder p="md" component="section" aria-labelledby="assumptions-heading">
        <Title order={4} mb="xs" id="assumptions-heading">
          Assumptions
        </Title>
        {/* Every value comes from the reference data; only the labels are fixed. */}
        <Title order={5} mb={4}>
          Data
        </Title>
        <List size="sm" mb="sm">
          <List.Item>
            <b>Baseline:</b> <Value>{baseline.source}</Value>, revision <Value>{baseline.id}</Value>, updated{' '}
            <Value>{baseline.updated_at}</Value>.{' '}
            {baseline.is_measured_telemetry ? 'Measured by telemetry.' : 'Not measured by telemetry.'}
          </List.Item>
          <List.Item>
            <b>Forecast opportunity:</b> <Value>{taskName(forecast.task_id)}</Value> from <Value>{baselineTriage}</Value> to{' '}
            <Value>{forecast.proposed_hours_per_week}</Value> {per}. {forecast.pilot_validated ? 'Validated by a pilot.' : 'Not validated by a pilot.'}
          </List.Item>
        </List>
        <Title order={5} mb={4}>
          Skills needed
        </Title>
        <List size="sm">
          {skills.map((s) => (
            <List.Item key={s.task_id}>
              {s.skill} coverage is {s.coverage ?? 'unknown'}.
              {/* Free text from the source, shown as written. */}
              <Text size="sm" c="dimmed" fs="italic" pl="sm" mt={4} style={{ borderLeft: '3px solid var(--mantine-color-gray-4)' }}>
                Note: {s.note}
              </Text>
            </List.Item>
          ))}
        </List>
      </Paper>

      <Paper withBorder p="md">
        <Title order={4} mb="xs">
          Decision record
        </Title>
        <Stack gap="sm">
          <NativeSelect
            label={
              <>
                Accountable owner <RequiredLabel />
              </>
            }
            required
            withAsterisk={false}
            value={owner}
            onChange={(e) => {
              setOwner(e.currentTarget.value);
              touch('owner_user_id');
              clearServerErrors('owner_user_id');
            }}
            onBlur={() => touch('owner_user_id')}
            error={decisionError('owner_user_id')}
            data={[
              { value: '', label: 'Choose an owner', disabled: true },
              ...users.map((u) => ({ value: u.id, label: `${u.name}, ${u.title}` })),
            ]}
          />
          <Textarea
            label={
              <>
                Rationale <RequiredLabel />
              </>
            }
            required
            withAsterisk={false}
            description={`Why this split? ${rationale.trim().length}/${RATIONALE_MAX} characters`}
            value={rationale}
            onChange={(e) => {
              setRationale(e.currentTarget.value);
              clearServerErrors('rationale');
            }}
            onBlur={() => touch('rationale')}
            error={decisionError('rationale')}
            rows={3}
          />
          <Text size="sm">
            Author: {author.name}
          </Text>
          <Text size="sm">
            Status: <b>{saved ? 'Draft, not approved' : 'Not saved yet'}</b>.
            {saved && (
              <>
                {' '}
                Owner: {userName(saved.owner_user_id)}. Last saved {new Date(saved.updated_at).toLocaleString()}.
                {showUnsavedLabel && <b> Unsaved changes.</b>}
              </>
            )}
          </Text>
          <Group>
            <Button onClick={save} loading={saving}>
              Save draft
            </Button>
          </Group>
          {saveFailed && <Alert color="red">Not saved. Your changes are still here. Try again.</Alert>}
          {((blockedAttempt && !result.valid) || serverErrors.length > 0) && (
            <Alert color="red">
              Not saved. Fix the highlighted fields and try again.
              {otherServerErrors.map((e, i) => (
                <div key={i}>{e.message}</div>
              ))}
            </Alert>
          )}
          <Text size="xs" c="dimmed">
            Saving keeps a draft for review. It does not approve the proposal or change anyone's work.
          </Text>
        </Stack>
      </Paper>
    </Stack>
  );
}

// Read-only: where the forecast comes from, how far to trust it, and what it changes below.
function ForecastPanel({ ctx, per }: { ctx: Context; per: string }) {
  const { baseline, forecast, skills } = ctx;
  const task = (id: string) => baseline.tasks.find((t) => t.id === id)!;
  const from = task(forecast.task_id).hours_per_week;
  const to = forecast.proposed_hours_per_week;
  const skillFor = (taskId: string) => skills.find((s) => s.task_id === taskId);
  // null (or missing on older seeded rows) means no measured outcomes.
  const measured = forecast.measured_outcomes != null;

  return (
    <Paper withBorder p="md" component="section" aria-labelledby="forecast-heading">
      <Title order={4} id="forecast-heading">
        Forecast opportunity
      </Title>
      <Text size="sm" c="dimmed" mb="sm">
        {forecast.source}, {forecast.estimated_at}
      </Text>
      <Stack gap="sm">
        <div>
          <Text size="sm" fw={700}>
            Opportunity
          </Text>
          <Text size="sm">
            Spending <Value>{to}</Value> instead of <Value>{from}</Value> {per} on{' '}
            <Value>{task(forecast.task_id).name}</Value> would release <Value>{from - to}</Value> {per}.
          </Text>
        </div>
        <div>
          <Text size="sm" fw={700}>
            Verification
          </Text>
          <Text size="sm">
            {forecast.pilot_validated ? 'Piloted.' : 'Not piloted.'} {measured ? 'Measured.' : 'Not measured.'}
          </Text>
        </div>
        <div>
          <Text size="sm" fw={700}>
            Next steps
          </Text>
          <Text size="sm">You can allocate released hours to:</Text>
          <List size="sm">
            {forecast.allowed_allocation_task_ids.map((id) => {
              const skill = skillFor(id);
              return (
                <List.Item key={id}>
                  <Value>{task(id).name}</Value>
                  {skill && (
                    <>
. Needs <Value>{skill.skill.toLowerCase()}</Value>. Coverage{' '}
                      <Value>{skill.coverage ?? 'unknown'}</Value>.
                    </>
                  )}
                </List.Item>
              );
            })}
          </List>
          <Text size="sm">
            In the proposal below, you can cut time on <Value>{task(forecast.task_id).name}</Value> by any amount from 0
            to <Value>{from}</Value> {per}.
          </Text>
        </div>
      </Stack>
    </Paper>
  );
}

function RequiredLabel() {
  return (
    <Text span size="xs" c="dimmed" fw={400}>
      (required)
    </Text>
  );
}

// A value taken from the data, styled so it reads as a variable rather than fixed wording.
function Value({ children }: { children: ReactNode }) {
  return (
    <Text span inherit fw={600} bg="gray.1" px={4} style={{ borderRadius: 4 }} data-value>
      {children}
    </Text>
  );
}

function HoursField(props: {
  label: string;
  value: HoursInput;
  onChange: (v: HoursInput) => void;
  error?: string | boolean;
  prefix?: string;
  inputRef?: Ref<HTMLInputElement>;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}) {
  return (
    <NumberInput
      ref={props.inputRef}
      onKeyDown={props.onKeyDown}
      aria-label={props.label}
      value={props.value}
      onChange={props.onChange}
      error={props.error}
      prefix={props.prefix}
      allowNegative={false}
      allowDecimal={false}
      clampBehavior="none"
      hideControls
      variant="filled"
      size="xs"
      w={80}
      ml="auto"
      styles={{ input: { textAlign: 'right', fontWeight: 600 } }}
    />
  );
}

// Whether released hours cover the allocations, as line items. Only the status line is announced.
function TotalsCheck({ result, per }: { result: ProposalResult; per: string }) {
  const over = result.unallocated < 0;
  return (
    <Paper withBorder p="md" component="section" aria-label="Totals check" maw={360} ml="auto">
      <Text fw={700} c={result.reconciles ? 'teal.8' : 'red.8'} aria-live="polite" mb="xs">
        {result.reconciles ? '✓ Totals reconcile' : "✗ Totals don't reconcile"}
      </Text>
      <Table>
        <Table.Tbody>
          <Table.Tr>
            <Table.Th scope="row" fw={400}>
              Released {per}
            </Table.Th>
            <Table.Td ta="right">{result.released}</Table.Td>
          </Table.Tr>
          <Table.Tr>
            <Table.Th scope="row" fw={400}>
              Allocated {per}
            </Table.Th>
            <Table.Td ta="right">{result.allocated}</Table.Td>
          </Table.Tr>
          <Table.Tr c={over ? 'red.8' : undefined} fw={over ? 700 : undefined}>
            <Table.Th scope="row" fw="inherit">
              {over ? 'Over-allocated by' : 'Unallocated'}
            </Table.Th>
            <Table.Td ta="right">{Math.abs(result.unallocated)}</Table.Td>
          </Table.Tr>
        </Table.Tbody>
      </Table>
    </Paper>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function skillNote(s: Skill) {
  return `Needs ${s.skill.toLowerCase()}. Coverage ${s.coverage ?? 'unknown'}.`;
}
