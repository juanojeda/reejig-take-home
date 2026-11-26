// Proposal rules: the only place calculation and validation rules live.
// Pure functions, shared by the screen and the server.

export function totalHours(tasks: { hours_per_week: number }[]): number {
  return tasks.reduce((sum, t) => sum + t.hours_per_week, 0);
}
