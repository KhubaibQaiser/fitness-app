import { and, asc, eq, isNull } from 'drizzle-orm';
import { type Actor } from '@gymos/core/rbac';
import { type UnitPrefs } from '@gymos/core/units';
import { schema as s, type Db } from '@gymos/db';
import { type CurrencyCode, type LocaleCode } from '../tenancy/manifest';

export type Principal = {
  readonly actor: Actor;
  readonly userId: string;
  /** Null for non-coach actors (e.g. CLIENT in Phase 4). */
  readonly coachId: string | null;
  readonly orgId: string;
  /** The name on the organization row for `orgId`: the principal's own gym, never another's. */
  readonly orgName: string;
  readonly outletId: string;
  readonly name: string;
  readonly email: string | null;
  readonly unitPref: 'metric' | 'imperial' | null;
  readonly unitPrefs: UnitPrefs | null;
  readonly defaultCountry: string | null;
  readonly locale: LocaleCode;
  readonly currencyPref: CurrencyCode | null;
};

export class NoLiveAccountError extends Error {
  constructor(
    readonly userId: string,
    reason: string,
  ) {
    super(reason);
    this.name = 'NoLiveAccountError';
  }
}

/**
 * Resolve a principal for a specific user — per-request, no process-global cache.
 * Callers must pass a verified userId from a JWT (or equivalent).
 */
export const resolvePrincipal = async (
  db: Db,
  userId: string,
  orgId?: string,
): Promise<Principal> => {
  const [user] = await db
    .select({
      userId: s.users.id,
      name: s.users.name,
      email: s.users.email,
      unitPref: s.users.unitPref,
      unitPrefs: s.users.unitPrefs,
      defaultCountry: s.users.defaultCountry,
      locale: s.users.locale,
      currencyPref: s.users.currencyPref,
    })
    .from(s.users)
    .where(and(eq(s.users.id, userId), isNull(s.users.deletedAt)))
    .limit(1);
  if (!user) throw new NoLiveAccountError(userId, `user not found: ${userId}`);

  // Each row carries its own organization's name, joined on that membership's `orgId` and nothing else:
  // the row that sets the principal's org id is the row that names it. No caller input reaches the join.
  const liveMemberships = await db
    .select({
      role: s.memberships.role,
      orgId: s.memberships.orgId,
      outletId: s.memberships.outletId,
      orgName: s.organizations.name,
    })
    .from(s.memberships)
    .innerJoin(s.organizations, eq(s.organizations.id, s.memberships.orgId))
    .where(
      and(
        eq(s.memberships.userId, user.userId),
        orgId === undefined ? undefined : eq(s.memberships.orgId, orgId),
        isNull(s.memberships.revokedAt),
        isNull(s.organizations.deletedAt),
      ),
    )
    .orderBy(asc(s.memberships.createdAt), asc(s.memberships.id));
  const first = liveMemberships[0];
  // An inner join: a membership whose organization row is missing comes back as no row, and fails here.
  if (!first) {
    throw new NoLiveAccountError(
      userId,
      `memberships, or their organization, missing for user ${userId}`,
    );
  }
  const membershipRows = liveMemberships.filter((m) => m.orgId === first.orgId);

  const [coach] = await db
    .select({ coachId: s.coaches.id })
    .from(s.coaches)
    .where(and(eq(s.coaches.userId, user.userId), isNull(s.coaches.deletedAt)))
    .limit(1);

  const assignments =
    coach === undefined
      ? []
      : await db
          .select({ clientId: s.coachAssignments.clientId, outletId: s.coachAssignments.outletId })
          .from(s.coachAssignments)
          .innerJoin(s.outlets, eq(s.outlets.id, s.coachAssignments.outletId))
          .where(
            and(
              eq(s.coachAssignments.coachId, coach.coachId),
              eq(s.outlets.orgId, first.orgId),
              isNull(s.coachAssignments.unassignedAt),
            ),
          )
          .orderBy(asc(s.coachAssignments.assignedAt), asc(s.coachAssignments.id));

  const outletIds = [
    ...new Set(
      membershipRows
        .flatMap((m) => (m.outletId === null ? [] : [m.outletId]))
        .concat(assignments.map((a) => a.outletId)),
    ),
  ];

  // Prefer an explicit outlet membership; fall back to first assignment outlet;
  // last resort: any outlet in the org (org-wide admins without outlet membership).
  let outletId = outletIds[0];
  if (outletId === undefined) {
    const [fallback] = await db
      .select({ id: s.outlets.id })
      .from(s.outlets)
      .where(and(eq(s.outlets.orgId, first.orgId), isNull(s.outlets.deletedAt)))
      .orderBy(asc(s.outlets.createdAt), asc(s.outlets.id))
      .limit(1);
    if (!fallback) throw new Error(`no outlet for org ${first.orgId}`);
    outletId = fallback.id;
  }

  return {
    userId: user.userId,
    coachId: coach?.coachId ?? null,
    orgId: first.orgId,
    orgName: first.orgName,
    outletId,
    name: user.name,
    email: user.email,
    unitPref: user.unitPref,
    unitPrefs: user.unitPrefs,
    defaultCountry: user.defaultCountry,
    locale: user.locale as LocaleCode,
    currencyPref: user.currencyPref,
    actor: {
      userId: user.userId,
      roles: membershipRows.map((m) => m.role),
      scope: {
        userId: user.userId,
        orgId: first.orgId,
        orgWide: membershipRows.some((m) => m.role === 'ORG_ADMIN' && m.outletId === null),
        outletIds: outletIds.length > 0 ? outletIds : [outletId],
        assignedClientIds: assignments.map((a) => a.clientId),
      },
    },
  };
};

/** No-op retained so existing test imports keep compiling; cache no longer exists. */
export const resetPrincipalCache = (): void => {
  // intentionally empty — principal resolution is per-request
};

export type UpdateUserPrefsInput = {
  locale?: LocaleCode;
  currencyPref?: CurrencyCode;
  unitPrefs?: UnitPrefs;
  defaultCountry?: string;
};

/** Persist user prefs on `users`. */
export const updateUserPrefs = async (
  db: Db,
  userId: string,
  prefs: UpdateUserPrefsInput,
): Promise<void> => {
  const patch: {
    locale?: LocaleCode;
    currencyPref?: CurrencyCode;
    unitPrefs?: UnitPrefs;
    defaultCountry?: string;
    unitPref?: 'metric' | 'imperial';
  } = {};
  if (prefs.locale !== undefined) patch.locale = prefs.locale;
  if (prefs.currencyPref !== undefined) patch.currencyPref = prefs.currencyPref;
  if (prefs.unitPrefs !== undefined) {
    patch.unitPrefs = prefs.unitPrefs;
    patch.unitPref = prefs.unitPrefs.weight === 'lb' ? 'imperial' : 'metric';
  }
  if (prefs.defaultCountry !== undefined) patch.defaultCountry = prefs.defaultCountry;

  await db.update(s.users).set(patch).where(eq(s.users.id, userId));
};
