// Shapes of reference data we read but don't own (baseline, forecast, skills, users),
// and of the proposal we do own.

export type Team = { id: string; name: string; period: string };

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
  /** null until outcomes are measured. Missing on forecast rows seeded before this field existed. */
  measured_outcomes?: unknown;
};

export type Skill = { task_id: string; skill: string; coverage: string | null; note: string };

export type User = { id: string; name: string; title: string; fictional: boolean };

export type Context = {
  team: Team;
  baseline: Baseline;
  forecast: Forecast;
  skills: Skill[];
  users: User[];
  currentUser: User;
};

export type Allocation = { task_id: string; hours: number };

/** The decisions a client sends. Everything else on a Proposal is set by the server. */
export type ProposalDecisions = {
  baseline_id: string;
  forecast_id: string;
  triage_hours: number;
  allocations: Allocation[];
  owner_user_id: string;
  rationale: string;
};

export type Proposal = ProposalDecisions & {
  id: string;
  author_user_id: string;
  status: 'draft';
  forecast_source: string;
  forecast_estimated_at: string;
  updated_at: string;
};
