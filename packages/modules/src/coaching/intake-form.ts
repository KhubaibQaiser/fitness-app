import { eq } from 'drizzle-orm';
import { DateTime } from 'luxon';
import {
  err,
  INTAKE_CONSENT_TEXT,
  INTAKE_MEASUREMENTS,
  ok,
  type IntakeDetails,
  type Result,
} from '@gymos/core';
import { parseDbTimestamp, schema as s, type Db, type DbOrTx } from '@gymos/db';
import { getActiveProfile } from '../nutrition/dietary';
import { getActiveGoal } from './goals';
import { latestWeightKg, listVitals } from './vitals';

export type IntakeFormError = { code: 'CLIENT_NOT_FOUND' } | { code: 'SIGNATURE_MISSING' };

export type IntakeForm = {
  details: IntakeDetails;
  consentText: string;
  signaturePngBase64: string;
  signedOn: string;
  detailsAsOf: string | null;
};

const DAY = 'd MMM yyyy';
const DAY_AND_TIME = `${DAY}, HH:mm`;

export const readIntakeDetails = async (db: DbOrTx, clientId: string): Promise<IntakeDetails> => {
  const [row] = await db
    .select({ client: s.clients, studio: s.organizations.name })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .innerJoin(s.organizations, eq(s.organizations.id, s.outlets.orgId))
    .where(eq(s.clients.id, clientId));
  if (!row) throw new Error(`client missing: ${clientId}`);
  const vitals = await listVitals(db, clientId);
  const weightKg = await latestWeightKg(db, clientId);
  const goal = await getActiveGoal(db, clientId);
  const profile = await getActiveProfile(db, clientId);

  const { client, studio } = row;
  const measurements: IntakeDetails['measurements'] = {};
  for (const key of INTAKE_MEASUREMENTS) {
    const cm = vitals.find((row) => row[key] !== null)?.[key];
    if (cm != null) measurements[key] = cm;
  }
  if (measurements.armLeftCm ?? measurements.armRightCm) delete measurements.armCm;
  if (measurements.thighLeftCm ?? measurements.thighRightCm) delete measurements.thighCm;
  return {
    studio,
    name: client.name,
    sex: client.sex,
    dob: client.dob,
    phone: client.phone,
    email: client.email,
    heightCm: client.heightCm,
    activityLevel: client.activityLevel,
    medicalFlags: client.medicalFlags,
    weightKg,
    measurements,
    goal: goal && {
      preset: goal.preset,
      rate: goal.rate,
      startWeightKg: goal.startWeightKg,
      targetWeightKg: goal.targetWeightKg,
    },
    restrictions: (profile?.restrictions ?? []).map(({ type, code }) => ({ type, code })),
  };
};

export const getIntakeForm = async (
  db: Db,
  clientId: string,
): Promise<Result<IntakeForm, IntakeFormError>> => {
  const [row] = await db
    .select({ intake: s.clients.intake, timezone: s.outlets.timezone })
    .from(s.clients)
    .innerJoin(s.outlets, eq(s.outlets.id, s.clients.outletId))
    .where(eq(s.clients.id, clientId));
  if (!row) return err({ code: 'CLIENT_NOT_FOUND' });
  const { signedAt, signaturePngBase64, consentText, details } = row.intake ?? {};
  if (!signedAt || !signaturePngBase64) return err({ code: 'SIGNATURE_MISSING' });

  return ok({
    details: details ?? (await readIntakeDetails(db, clientId)),
    consentText: consentText ?? INTAKE_CONSENT_TEXT,
    signaturePngBase64,
    signedOn: parseDbTimestamp(signedAt).setZone(row.timezone).toFormat(DAY_AND_TIME),
    detailsAsOf: details ? null : DateTime.now().setZone(row.timezone).toFormat(DAY),
  });
};
