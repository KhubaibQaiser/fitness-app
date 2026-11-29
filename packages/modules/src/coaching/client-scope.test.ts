import { describe, expect, it } from 'vitest';
import { type Role } from '@gymos/core/rbac';
import { resolveClientScope, type ScopedPrincipal } from './client-scope';

const MAIN = 'outlet-main';
const OTHER = 'outlet-other';

const principal = (
  roles: Role[],
  opts: { coachId?: string; orgWide?: boolean; outletIds?: string[]; assigned?: string[] } = {},
): ScopedPrincipal => ({
  coachId: opts.coachId ?? null,
  orgId: 'org-1',
  actor: {
    userId: 'user-1',
    roles,
    scope: {
      userId: 'user-1',
      orgId: 'org-1',
      orgWide: opts.orgWide ?? false,
      outletIds: opts.outletIds ?? [MAIN],
      assignedClientIds: opts.assigned ?? [],
    },
  },
});

/**
 * Clients a coach may meet: their own in the main outlet, a colleague's there, one elsewhere in
 * the org, and one in another organization.
 */
const mine = { id: 'mine', outletId: MAIN, orgId: 'org-1', userId: null };
const colleagues = { id: 'colleague', outletId: MAIN, orgId: 'org-1', userId: null };
const elsewhere = { id: 'elsewhere', outletId: OTHER, orgId: 'org-1', userId: null };
const otherOrg = { id: 'other-org', outletId: 'outlet-other-org', orgId: 'org-2', userId: null };
const visible = (p: ScopedPrincipal, choice?: 'mine' | 'all') => {
  const scope = resolveClientScope(p, choice);
  if (!scope.ok) throw new Error(scope.error.code);
  return {
    choice: scope.value.choice,
    ids: [mine, colleagues, elsewhere, otherOrg].filter(scope.value.includes).map((c) => c.id),
  };
};

describe('resolveClientScope', () => {
  it('an admin who coaches: mine by default, the whole org with all', () => {
    const adminCoach = principal(['COACH', 'ORG_ADMIN'], {
      coachId: 'coach-1',
      orgWide: true,
      assigned: ['mine'],
    });
    expect(visible(adminCoach)).toEqual({ choice: 'mine', ids: ['mine'] });
    expect(visible(adminCoach, 'all')).toEqual({
      choice: 'all',
      ids: ['mine', 'colleague', 'elsewhere'],
    });
  });

  it('an admin with no coach profile: all by default, and mine is refused', () => {
    const admin = principal(['ORG_ADMIN'], { orgWide: true, outletIds: [] });
    expect(visible(admin)).toEqual({ choice: 'all', ids: ['mine', 'colleague', 'elsewhere'] });
    expect(resolveClientScope(admin, 'mine')).toEqual({
      ok: false,
      error: { code: 'COACH_REQUIRED' },
    });
  });

  it('an outlet manager: their outlet only', () => {
    expect(visible(principal(['OUTLET_ADMIN']))).toEqual({
      choice: 'all',
      ids: ['mine', 'colleague'],
    });
  });

  it('a COACH-only coach: all never widens to the outlet', () => {
    const coach = principal(['COACH'], { coachId: 'coach-1', assigned: ['mine'] });
    expect(visible(coach)).toEqual({ choice: 'mine', ids: ['mine'] });
    expect(visible(coach, 'all')).toEqual({ choice: 'all', ids: ['mine'] });
  });

  it('a role without client.list sees nothing, even with a coach profile and assignments', () => {
    expect(visible(principal(['INSTRUCTOR']))).toEqual({ choice: 'all', ids: [] });
    const instructorCoach = principal(['INSTRUCTOR'], { coachId: 'coach-1', assigned: ['mine'] });
    expect(visible(instructorCoach)).toEqual({ choice: 'mine', ids: [] });
    expect(visible(instructorCoach, 'all')).toEqual({ choice: 'all', ids: [] });
  });

  it('allows() answers per grant: front desk may read check-ins but not vitals or plans', () => {
    const scope = resolveClientScope(principal(['FRONT_DESK']));
    if (!scope.ok) throw new Error(scope.error.code);
    expect(scope.value.allows('checkin.read', mine)).toBe(true);
    expect(scope.value.allows('vitals.read', mine)).toBe(false);
    expect(scope.value.allows('plan.read', mine)).toBe(false);
    expect(scope.value.allows('checkin.read', elsewhere)).toBe(false);
  });

  it("allows() keeps an org-wide admin to the admin's own organization", () => {
    const scope = resolveClientScope(principal(['COACH', 'ORG_ADMIN'], { orgWide: true }), 'all');
    if (!scope.ok) throw new Error(scope.error.code);
    for (const action of ['client.read', 'vitals.read', 'checkin.read', 'plan.read'] as const) {
      expect(scope.value.allows(action, elsewhere), action).toBe(true);
      expect(scope.value.allows(action, otherOrg), action).toBe(false);
    }
  });
});
