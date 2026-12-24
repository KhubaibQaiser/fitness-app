import { describe, expect, it } from 'vitest';
import { ACTIONS } from './actions';
import { can, type Actor } from './can';
import { MATRIX } from './matrix';
import { ROLES } from './roles';
import { scopeAllows, type ScopeSet } from './scope';

const ORG = 'org-own';
const OTHER_ORG = 'org-other';

const scope = (partial: Partial<ScopeSet>): ScopeSet => ({
  userId: 'u-coach',
  orgId: ORG,
  orgWide: false,
  outletIds: [],
  assignedClientIds: [],
  ...partial,
});

describe('matrix shape', () => {
  it('defines grants for every role', () => {
    for (const role of ROLES) {
      expect(MATRIX[role]).toBeDefined();
    }
  });

  it('only references known actions', () => {
    const known = new Set<string>(ACTIONS);
    for (const role of ROLES) {
      for (const action of Object.keys(MATRIX[role])) {
        expect(known.has(action), `${role} grants unknown action ${action}`).toBe(true);
      }
    }
  });
});

describe('scopeAllows', () => {
  it('org level requires orgWide and a resource in the actor organization', () => {
    const admin = scope({ orgWide: true });
    expect(scopeAllows('org', admin, { orgId: ORG })).toBe(true);
    expect(scopeAllows('org', admin, { orgId: OTHER_ORG })).toBe(false);
    expect(scopeAllows('org', admin, {})).toBe(false);
    expect(scopeAllows('org', admin, { clientId: 'c1', outletId: 'o1' })).toBe(false);
    expect(scopeAllows('org', scope({}), { orgId: ORG })).toBe(false);
  });

  it('outlet level matches outlet membership, or orgWide inside the actor organization', () => {
    const member = scope({ outletIds: ['o1'] });
    expect(scopeAllows('outlet', member, { outletId: 'o1', orgId: ORG })).toBe(true);
    expect(scopeAllows('outlet', member, { outletId: 'o1' })).toBe(true);
    expect(scopeAllows('outlet', member, { outletId: 'o2', orgId: ORG })).toBe(false);
    expect(scopeAllows('outlet', member, { orgId: ORG })).toBe(false);
    expect(scopeAllows('outlet', member, {})).toBe(false);

    const admin = scope({ orgWide: true });
    expect(scopeAllows('outlet', admin, { outletId: 'anything', orgId: ORG })).toBe(true);
    expect(scopeAllows('outlet', admin, { outletId: 'anything', orgId: OTHER_ORG })).toBe(false);
    expect(scopeAllows('outlet', admin, { outletId: 'anything' })).toBe(false);
  });

  it('assigned level matches the coach assignment set only, whatever the organization', () => {
    const coach = scope({ assignedClientIds: ['c1'] });
    expect(scopeAllows('assigned', coach, { clientId: 'c1', orgId: ORG })).toBe(true);
    expect(scopeAllows('assigned', coach, { clientId: 'c1' })).toBe(true);
    expect(scopeAllows('assigned', coach, { clientId: 'c2', orgId: ORG })).toBe(false);
    expect(scopeAllows('assigned', coach, { clientId: 'c2', orgId: OTHER_ORG })).toBe(false);
    expect(scopeAllows('assigned', coach, {})).toBe(false);
    expect(scopeAllows('assigned', scope({ orgWide: true }), { clientId: 'c2', orgId: ORG })).toBe(
      false,
    );
  });

  it('self level matches the owning user only, whatever the organization', () => {
    expect(scopeAllows('self', scope({}), { ownerUserId: 'u-coach', orgId: ORG })).toBe(true);
    expect(scopeAllows('self', scope({}), { ownerUserId: 'u-coach' })).toBe(true);
    expect(scopeAllows('self', scope({}), { ownerUserId: 'someone-else', orgId: ORG })).toBe(false);
    expect(scopeAllows('self', scope({}), { ownerUserId: 'someone-else', orgId: OTHER_ORG })).toBe(
      false,
    );
    expect(scopeAllows('self', scope({}), {})).toBe(false);
  });
});

describe('can()', () => {
  const coach: Actor = {
    userId: 'u-coach',
    roles: ['COACH'],
    scope: scope({ assignedClientIds: ['c1'] }),
  };

  it('lets a coach write vitals for an assigned client only', () => {
    expect(can(coach, 'vitals.write', { clientId: 'c1' })).toBe(true);
    expect(can(coach, 'vitals.write', { clientId: 'c-unassigned' })).toBe(false);
  });

  it('lets a coach add a client at their own outlet, and manage only assigned ones', () => {
    const joined: Actor = { ...coach, scope: scope({ outletIds: ['o1'] }) };
    expect(can(joined, 'client.create', { orgId: ORG, outletId: 'o1' })).toBe(true);
    expect(can(joined, 'client.create', { orgId: ORG, outletId: 'o2' })).toBe(false);
    expect(can(joined, 'client.create', { orgId: ORG })).toBe(false);
    expect(can(joined, 'client.manage', { orgId: ORG, outletId: 'o1', clientId: 'c1' })).toBe(
      false,
    );
    expect(can(joined, 'client.list', { orgId: ORG, outletId: 'o1', clientId: 'c1' })).toBe(false);
  });

  it('grants client.create to the org-wide roles and the coach only', () => {
    expect(ROLES.filter((role) => MATRIX[role]['client.create'] !== undefined)).toEqual([
      'PLATFORM_OPERATOR',
      'SUPER_ADMIN',
      'ORG_ADMIN',
      'COACH',
    ]);
  });

  it('denies actions absent from the role grants', () => {
    const frontDesk: Actor = {
      userId: 'u-fd',
      roles: ['FRONT_DESK'],
      scope: scope({ userId: 'u-fd', outletIds: ['o1'] }),
    };
    expect(can(frontDesk, 'plan.publish', { clientId: 'c1' })).toBe(false);
    expect(can(frontDesk, 'client.read', { outletId: 'o1' })).toBe(true);
  });

  it('grants through any of multiple roles (pilot coach = COACH + ORG_ADMIN)', () => {
    const pilotCoach: Actor = {
      userId: 'u-pilot',
      roles: ['COACH', 'ORG_ADMIN'],
      scope: scope({ userId: 'u-pilot', orgWide: true }),
    };
    expect(can(pilotCoach, 'client.manage', { orgId: ORG })).toBe(true);
    expect(can(pilotCoach, 'data.erase', { orgId: ORG })).toBe(true);
    expect(can(pilotCoach, 'client.read', { clientId: 'c-elsewhere', orgId: OTHER_ORG })).toBe(
      false,
    );
    expect(can(pilotCoach, 'vitals.write', { clientId: 'c-elsewhere', orgId: OTHER_ORG })).toBe(
      false,
    );
  });

  it('scopes clients to their own resources', () => {
    const client: Actor = {
      userId: 'u-client',
      roles: ['CLIENT'],
      scope: scope({ userId: 'u-client' }),
    };
    expect(can(client, 'plan.read', { ownerUserId: 'u-client' })).toBe(true);
    expect(can(client, 'plan.read', { ownerUserId: 'u-other' })).toBe(false);
    expect(can(client, 'plan.publish', { ownerUserId: 'u-client' })).toBe(false);
  });

  it('denies an org-level check that names no organization', () => {
    const admin: Actor = {
      userId: 'u-admin',
      roles: ['ORG_ADMIN'],
      scope: scope({ userId: 'u-admin', orgWide: true }),
    };
    expect(can(admin, 'foods.read', { orgId: ORG })).toBe(true);
    expect(can(admin, 'foods.read')).toBe(false);
  });
});
