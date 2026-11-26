import { Alert, Container, Loader, MantineProvider, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { Context, Skill } from '../shared/context.ts';
import { totalHours } from '../shared/rules.ts';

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

  const { baseline, forecast, skills, currentUser } = ctx;
  const roleName = (id: string) => baseline.roles.find((r) => r.id === id)?.name ?? id;
  const skillFor = (taskId: string) => skills.find((s) => s.task_id === taskId);
  const forecastTask = baseline.tasks.find((t) => t.id === forecast.task_id)!;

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
            <Table.Th ta="right">Baseline hours/week</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {baseline.tasks.map((task) => {
            const skill = skillFor(task.id);
            return (
              <Table.Tr key={task.id}>
                <Table.Td>
                  {task.name}
                  {skill && (
                    <Text size="xs" c="orange.8">
                      {skillNote(skill)}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{roleName(task.role_id)}</Table.Td>
                <Table.Td ta="right">{task.hours_per_week}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
        <Table.Tfoot>
          <Table.Tr>
            <Table.Th>Total</Table.Th>
            <Table.Th />
            <Table.Th ta="right">{totalHours(baseline.tasks)}</Table.Th>
          </Table.Tr>
        </Table.Tfoot>
      </Table>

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
            <b>Triage forecast</b>: {forecastTask.hours_per_week} → {forecast.proposed_hours_per_week} hours/week.{' '}
            {forecast.source} for AI-assisted triage, dated {forecast.estimated_at}.{' '}
            {forecast.pilot_validated ? 'Piloted, not measured.' : 'Not piloted, not measured.'}
          </Text>
          {skills.map((s) => (
            <Text size="sm" key={s.task_id}>
              <b>Skill gap</b> ({baseline.tasks.find((t) => t.id === s.task_id)?.name}): {skillNote(s)}. {s.note}
            </Text>
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}

function skillNote(s: Skill) {
  return `Needs: ${s.skill.toLowerCase()} · Coverage: ${s.coverage ?? 'unknown'}`;
}
