import { isNull, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { type ClientIntake } from '@gymos/core';
import { type UnitPrefs } from '@gymos/core/units';
import { clientStatusEnum, coachTierEnum, identityProviderEnum, roleEnum, sexEnum } from './enums';
import { createdAt, deletedAt, id, tstz, updatedAt } from './helpers';

export const organizations = pgTable(
  'organizations',
  {
    id: id(),
    name: text('name').notNull(),
    /** Uppercase join code for coach self-signup into an existing gym. */
    joinCode: text('join_code'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [uniqueIndex('organizations_join_code_uq').on(t.joinCode)],
);

export const outlets = pgTable('outlets', {
  id: id(),
  orgId: uuid('org_id')
    .notNull()
    .references(() => organizations.id),
  name: text('name').notNull(),
  /** IANA timezone — every outlet carries its own; there is no app timezone. */
  timezone: text('timezone').notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: deletedAt(),
});

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').unique(),
    /** E.164 — unique among active users when set. */
    phone: text('phone'),
    name: text('name').notNull(),
    /** Argon2id/scrypt hash; null until the user sets a password (e.g. clients in Phase 4). */
    passwordHash: text('password_hash'),
    emailVerifiedAt: tstz('email_verified_at'),
    phoneVerifiedAt: tstz('phone_verified_at'),
    locale: text('locale').notNull().default('en'),
    /** NULL falls back to the tenant default from the manifest. */
    unitPref: text('unit_pref', { enum: ['metric', 'imperial'] }),
    /** Granular display prefs; NULL falls back to the tenant manifest. */
    unitPrefs: jsonb('unit_prefs').$type<UnitPrefs>(),
    /** ISO 3166-1 alpha-2; NULL falls back to the tenant defaultCountry. */
    defaultCountry: text('default_country'),
    /** NULL falls back to the tenant default from the manifest. */
    currencyPref: text('currency_pref', {
      enum: ['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR'],
    }),
    avatarKey: text('avatar_key'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [uniqueIndex('users_phone_active_uq').on(t.phone).where(isNull(t.deletedAt))],
);

export const userIdentities = pgTable(
  'user_identities',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    provider: identityProviderEnum('provider').notNull(),
    issuer: text('issuer').notNull(),
    subject: text('subject').notNull(),
    emailAtLink: text('email_at_link').notNull(),
    createdAt: createdAt(),
    lastUsedAt: tstz('last_used_at').notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_identities_issuer_subject_uq').on(t.issuer, t.subject),
    uniqueIndex('user_identities_user_provider_uq').on(t.userId, t.provider),
    check(
      'user_identities_google_issuer',
      sql`${t.provider} <> 'google' OR ${t.issuer} = 'https://accounts.google.com'`,
    ),
  ],
);

/**
 * Per-org tenant config registry — branding, locales, AI config.
 * Seeded from infra/tenants/*.json; runtime loads by orgId (not a single process cache).
 */
export const tenantConfigs = pgTable('tenant_configs', {
  orgId: uuid('org_id')
    .primaryKey()
    .references(() => organizations.id),
  slug: text('slug').notNull().unique(),
  manifest: jsonb('manifest').$type<Record<string, unknown>>().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Role assignments — the authorization source of truth (never a users.role column). */
export const memberships = pgTable(
  'memberships',
  {
    id: id(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    role: roleEnum('role').notNull(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => organizations.id),
    /** NULL = org-wide scope. */
    outletId: uuid('outlet_id').references(() => outlets.id),
    createdBy: uuid('created_by').references(() => users.id),
    revokedAt: tstz('revoked_at'),
    createdAt: createdAt(),
  },
  (t) => [index('memberships_user_idx').on(t.userId)],
);

export const clients = pgTable(
  'clients',
  {
    id: id(),
    /** Members get login accounts in P2; pilot clients have no user. */
    userId: uuid('user_id').references(() => users.id),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    name: text('name').notNull(),
    sex: sexEnum('sex').notNull(),
    dob: text('dob'), // ISO date; nullable — age gates use it when present
    phone: text('phone'),
    email: text('email'),
    heightCm: numeric('height_cm', { precision: 5, scale: 1, mode: 'number' }),
    activityLevel: numeric('activity_level', { precision: 4, scale: 3, mode: 'number' }),
    /** Drives safety gates + onboarding medical answers. */
    medicalFlags: jsonb('medical_flags').$type<{
      pregnant?: boolean | undefined;
      conditions?: string[] | undefined;
      physicianClearanceRequired?: boolean | undefined;
    }>(),
    status: clientStatusEnum('status').notNull().default('active'),
    /** Intake meta (e-sign + display prefs). Null until onboarding completes. */
    intake: jsonb('intake').$type<ClientIntake>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [index('clients_outlet_idx').on(t.outletId), index('clients_status_idx').on(t.status)],
);

export const coaches = pgTable('coaches', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id),
  tier: coachTierEnum('tier').notNull().default('senior'),
  caseloadLimit: integer('caseload_limit'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  deletedAt: deletedAt(),
});

export const coachAssignments = pgTable(
  'coach_assignments',
  {
    id: id(),
    coachId: uuid('coach_id')
      .notNull()
      .references(() => coaches.id),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    assignedBy: uuid('assigned_by').references(() => users.id),
    assignedAt: tstz('assigned_at').notNull().defaultNow(),
    unassignedAt: tstz('unassigned_at'),
  },
  (t) => [
    index('coach_assignments_coach_idx').on(t.coachId),
    uniqueIndex('coach_assignments_active_client_uq').on(t.clientId).where(isNull(t.unassignedAt)),
  ],
);

export const coachNotes = pgTable(
  'coach_notes',
  {
    id: id(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    coachId: uuid('coach_id')
      .notNull()
      .references(() => coaches.id),
    body: text('body').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    index('coach_notes_client_idx').on(t.clientId),
    index('coach_notes_outlet_idx').on(t.outletId),
  ],
);

/**
 * A coach's unfinished intake (rulings O7): the onboarding fields saved so far, never the
 * signature. Only the coach who started it can read it; it expires 30 days after its last save
 * and is deleted when the client is created.
 */
export const intakeDrafts = pgTable(
  'intake_drafts',
  {
    id: id(),
    coachId: uuid('coach_id')
      .notNull()
      .references(() => coaches.id),
    outletId: uuid('outlet_id')
      .notNull()
      .references(() => outlets.id),
    /** S08's step, 1 to 5. */
    step: smallint('step').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('intake_drafts_coach_updated_idx').on(t.coachId, t.updatedAt)],
);

export const isMetricPref = (pref: string | null): boolean => pref !== 'imperial';

export type MedicalFlags = {
  pregnant?: boolean | undefined;
  conditions?: string[] | undefined;
};
export const hasMedicalFlags = (flags: MedicalFlags | null): boolean =>
  flags !== null && (flags.pregnant === true || (flags.conditions?.length ?? 0) > 0);
