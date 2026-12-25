import { type ClientScope, type Restriction, type RosterQuery } from '@gymos/contracts';

/** Query-key factory — the single vocabulary for cache identity. */
export const qk = {
  me: ['me'] as const,
  mealInstructions: ['me', 'meal-instructions'] as const,
  config: ['config'] as const,
  clients: (q?: string) => ['clients', q ?? ''] as const,
  rosterAll: ['roster'] as const,
  roster: (query: Omit<RosterQuery, 'cursor' | 'position'>) => ['roster', query] as const,
  /** One page read by its place (`position`), apart from the infinite list of the same query. */
  rosterPage: (query: Omit<RosterQuery, 'cursor' | 'position'>, position: number) =>
    ['roster', query, position] as const,
  clientDetail: (id: string) => ['clients', 'detail', id] as const,
  vitals: (clientId: string) => ['vitals', clientId] as const,
  notes: (clientId: string) => ['notes', clientId] as const,
  progress: (clientId: string) => ['progress', clientId] as const,
  dietary: (clientId: string) => ['dietary', clientId] as const,
  goals: (clientId: string) => ['goals', clientId] as const,
  dueCheckIns: ['check-ins', 'due'] as const,
  clientCheckIns: (clientId: string) => ['check-ins', clientId] as const,
  checkIn: (id: string) => ['check-ins', 'one', id] as const,
  intakeDrafts: ['intake-drafts', 'list'] as const,
  intakeDraft: (id: string) => ['intake-drafts', 'one', id] as const,
  draftClient: (id: string) => ['intake-drafts', 'client', id] as const,
  plans: (clientId: string) => ['plans', clientId] as const,
  planResults: (clientId: string) => ['plans', clientId, 'results'] as const,
  /** Under the client's plans, so every write that invalidates them also refreshes the answer. */
  dietaryPreview: (clientId: string, restrictions: readonly Restriction[]) =>
    ['plans', clientId, 'dietary-preview', restrictions] as const,
  /** Every plan read; a publish changes each draft's diff against the live version. */
  allPlans: ['plan'] as const,
  plan: (planId: string) => ['plan', planId] as const,
  /** Under the plan's key, so invalidating the plan also refreshes its drift and diff. */
  planDrift: (planId: string) => ['plan', planId, 'drift'] as const,
  planDiff: (planId: string) => ['plan', planId, 'diff'] as const,
  foods: (q?: string, clientId?: string) =>
    clientId === undefined
      ? (['foods', q ?? ''] as const)
      : (['plans', clientId, 'foods', q ?? ''] as const),
  notifications: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  /** Per scope; with no scope (the server's default) the key is also the prefix for every scope. */
  today: (scope?: ClientScope) => (scope === undefined ? ['today'] : ['today', scope]),
  pulse: (scope?: ClientScope) => (scope === undefined ? ['pulse'] : ['pulse', scope]),
};
