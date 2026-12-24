import { randomBytes, scrypt as scryptCb } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from '../client';
import { errorForLog } from '../error-log';
import { seed } from '../seed';

/**
 * Seed CLI. Hashes `PILOT_COACH_PASSWORD` (required, at least 12 characters) with the
 * same scrypt format as `@gymos/modules/identity`, or accepts a precomputed
 * `PILOT_COACH_PASSWORD_HASH`. packages/db must not import modules (boundary).
 *
 * Also loads `infra/tenants/pilot.json` into `tenant_configs` so the API registry
 * has a per-org manifest from day one.
 *
 * An optional first argument adds that many extra demo clients for a full local roster:
 * `pnpm db:seed 500`. Without it the seed is unchanged.
 */
const scrypt = (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scryptCb(password, salt, keylen, options, (err, derived) => {
      if (err) reject(err);
      else resolve(derived);
    });
  });

const hashPasswordLocal = async (password: string): Promise<string> => {
  const N = 16384;
  const r = 8;
  const p = 1;
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${salt.toString('hex')}$${derived.toString('hex')}`;
};

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const presetHash = process.env.PILOT_COACH_PASSWORD_HASH;
const coachPassword = process.env.PILOT_COACH_PASSWORD;
let coachPasswordHash: string | undefined;
// An empty value (a blank line in .env) counts as unset.
if (presetHash !== undefined && presetHash !== '') {
  coachPasswordHash = presetHash;
} else if (coachPassword !== undefined && coachPassword.length >= 12) {
  coachPasswordHash = await hashPasswordLocal(coachPassword);
}
if (coachPasswordHash === undefined) {
  console.error(
    'Set PILOT_COACH_PASSWORD to a value you choose, at least 12 characters (or set PILOT_COACH_PASSWORD_HASH). The seed has no default password.',
  );
  process.exit(1);
}

const extraClientsArg = process.argv[2];
const extraClients = extraClientsArg === undefined ? 0 : Number(extraClientsArg);
// Digits only (Number() also takes '', '1e3' and '0x10'), and capped so a typo cannot exhaust memory.
if (!/^\d+$/.test(extraClientsArg ?? '0') || extraClients > 5000) {
  console.error(
    `usage: seed [extraClients]: a whole number from 0 to 5000, got "${extraClientsArg}"`,
  );
  process.exit(1);
}

const manifestPath =
  process.env.TENANT_MANIFEST_PATH ??
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../../../infra/tenants/pilot.json',
  );
const tenantManifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
const tenantSlug =
  typeof tenantManifest.slug === 'string' && tenantManifest.slug.length > 0
    ? tenantManifest.slug
    : 'pilot';

const start = async (): Promise<void> => {
  const { db, close } = createDb(url, 1);
  try {
    const result = await seed(db, {
      coachPasswordHash,
      tenantManifest,
      tenantSlug,
      extraClients,
    });
    console.log('seeded:', result);
    console.log('tenant registry slug:', tenantSlug);
    console.log('pilot coach login: coach@pilot.local (password from PILOT_COACH_PASSWORD)');
  } finally {
    await close();
  }
};

await start().catch((error: unknown) => {
  console.error('Seed failed', errorForLog(error));
  process.exit(1);
});
