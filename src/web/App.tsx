import { Alert, Container, Loader, MantineProvider, NumberInput, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { Context, Skill } from '../shared/context.ts';
import { evaluateProposal, totalHours } from '../shared/rules.ts';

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
  const [ctx, setCtx] = useState<Context | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/context')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setCtx)
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <Alert color="red">Could not load the team's baseline. Refresh to try again.</Alert>;
  if (!ctx) return <Loader aria-label="Loading" />;
  return <Planner ctx={ctx} />;
}

// Mantine NumberInput gives '' when cleared; anything that isn't a number is "empty".
type HoursInput = number | string;
const isEmpty = (v: HoursInput) => typeof v !== 'number';

function Planner({ ctx }: { ctx: Context }) {
  const { baseline, forecast, skills, currentUser } = ctx;
  const destinations = forecast.allowed_allocation_task_ids;
  const [triage, setTriage] = useState<HoursInput>(forecast.proposed_hours_per_week);
  const [added, setAdded] = useState<Record<string, HoursInput>>(() =>
    Object.fromEntries(destinations.map((id) => [id, 0])),
  );

  const result = evaluateProposal(
    {
      triage_hours: isEmpty(triage) ? null : triage,
      allocations: destinations.map((id) => ({ task_id: id, hours: isEmpty(added[id]) ? null : added[id] })),
    },
    ctx,
  );
  // Empty fields get "Required" before any rule message.
  const errorFor = (field: string, value: HoursInput) =>
    isEmpty(value) ? 'Required' : result.errors.find((e) => e.field === field)?.message;
  const overallErrors = result.errors.filter((e) => e.field === 'allocations');

  const roleName = (id: string) => baseline.roles.find((r) => r.id === id)?.name ?? id;
  const task = (id: string) => baseline.tasks.find((t) => t.id === id)!;
  const taskName = (id: string) => task(id).name;
  const skillFor = (taskId: string) => skills.find((s) => s.task_id === taskId);
  const baselineTotal = totalHours(baseline.tasks);

  return (
    <Stack>
      <Title order={2}>Customer Support — weekly capacity proposal</Title>
      <Text size="sm" c="dimmed">
        Signed in as {currentUser.name}, {currentUser.title} (fictional user)
      </Text>

      <Table withTableBorder>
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
                      onChange={(v) => setAdded((prev) => ({ ...prev, [line.id]: v }))}
                      error={errorFor(`allocations.${line.id}`, added[line.id])}
                      prefix="+"
                    />
                  ) : (
                    signed(line.change)
                  )}
                </Table.Td>
                <Table.Td ta="right">
                  {isTriage ? (
                    <>
                      <HoursField
                        label="Proposed triage hours"
                        value={triage}
                        onChange={setTriage}
                        error={errorFor('triage_hours', triage)}
                      />
                      <Text size="xs" c="dimmed">
                        {triage === forecast.proposed_hours_per_week
                          ? 'Forecast value'
                          : `Differs from forecast (${forecast.proposed_hours_per_week})`}
                      </Text>
                    </>
                  ) : (
                    line.proposed
                  )}
                </Table.Td>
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
          <SummaryRow label="Released hours/week (projected)" value={result.released} />
          <SummaryRow label="Allocated hours/week" value={result.allocated} />
          <SummaryRow label="Unallocated hours/week" value={result.unallocated} />
          <Table.Tr>
            <Table.Td colSpan={5}>
              <Text size="sm" c={result.reconciles ? 'teal.8' : 'red.8'}>
                Check: {result.proposedTotal} proposed + {result.unallocated} unallocated = {result.reconciliation}{' '}
                {result.reconciles
                  ? '✓'
                  : result.unallocated < 0
                    ? '✗ more hours allocated than released'
                    : `✗ expected ${baselineTotal}`}
              </Text>
            </Table.Td>
          </Table.Tr>
        </Table.Tfoot>
      </Table>
      {overallErrors.map((e) => (
        <Text key={e.message} size="sm" c="red.8">
          {e.message}
        </Text>
      ))}

      <Paper withBorder p="md">
        <Title order={4} mb="xs">
          Assumptions
        </Title>
        <Stack gap="xs">
          <Text size="sm">
            <b>Baseline</b> ({baseline.id}): {baseline.source}, updated {baseline.updated_at}.{' '}
            {baseline.is_measured_telemetry ? 'Measured.' : 'A planning input, not verified or measured.'}
          </Text>
          <Text size="sm">
            <b>Triage forecast</b>: {task(forecast.task_id).hours_per_week} →{' '}
            {forecast.proposed_hours_per_week} hours/week. {forecast.source} for AI-assisted triage, dated{' '}
            {forecast.estimated_at}. {forecast.pilot_validated ? 'Piloted, not measured.' : 'Not piloted, not measured.'}
          </Text>
          {skills.map((s) => (
            <Text size="sm" key={s.task_id}>
              <b>Skill gap</b> ({taskName(s.task_id)}): {skillNote(s)}. {s.note}
            </Text>
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}

function HoursField(props: {
  label: string;
  value: HoursInput;
  onChange: (v: HoursInput) => void;
  error?: string;
  prefix?: string;
}) {
  return (
    <NumberInput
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

function SummaryRow({ label, value }: { label: string; value: number }) {
  return (
    <Table.Tr>
      <Table.Td colSpan={4}>{label}</Table.Td>
      <Table.Td ta="right">{value}</Table.Td>
    </Table.Tr>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

function skillNote(s: Skill) {
  return `Needs: ${s.skill.toLowerCase()} · Coverage: ${s.coverage ?? 'unknown'}`;
}
