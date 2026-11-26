// Shapes of reference data we read but don't own (baseline, forecast, skills, users).

export type Task = { id: string; name: string; role_id: string; hours_per_week: number };
export type Role = { id: string; name: string };

export type Baseline = {
  id: string;
  source: string;
  updated_at: string;
  is_measured_telemetry: boolean;
  tasks: Task[];
  roles: Role[];
};

export type Forecast = {
  id: string;
  task_id: string;
  proposed_hours_per_week: number;
  source: string;
  estimated_at: string;
  pilot_validated: boolean;
  allowed_allocation_task_ids: string[];
};

export type Skill = { task_id: string; skill: string; coverage: string | null; note: string };

export type User = { id: string; name: string; title: string; fictional: true };

export type Context = {
  baseline: Baseline;
  forecast: Forecast;
  skills: Skill[];
  users: User[];
  currentUser: User;
};
