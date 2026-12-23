import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema as s, type Db } from '@gymos/db';
import { createChallenge, OTP_MAX_ATTEMPTS, verifyAndConsume, type OtpPurpose } from './otp';

const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../db/migrations',
);

const pepper = 'test-otp-pepper-at-least-32-characters!!';

let db: Db;

beforeAll(async () => {
  const client = new PGlite();
  const pglite = drizzle(client, { schema: s });
  await migrate(pglite, { migrationsFolder });
  db = pglite as unknown as Db;
});

describe('otp challenges', () => {
  it('consumes a valid code once', async () => {
    const created = await createChallenge(
      db,
      { pepper },
      {
        purpose: 'password_reset',
        email: 'otp-once@example.com',
        payload: { userId: 'x' },
      },
    );
    const ok = await verifyAndConsume(
      db,
      { pepper },
      {
        purpose: 'password_reset',
        email: 'otp-once@example.com',
        code: created.code,
      },
    );
    expect(ok.ok).toBe(true);

    const again = await verifyAndConsume(
      db,
      { pepper },
      {
        purpose: 'password_reset',
        email: 'otp-once@example.com',
        code: created.code,
      },
    );
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.reason).toBe('OTP_NOT_FOUND');
  });

  it('rejects wrong codes and locks after max attempts', async () => {
    await createChallenge(
      db,
      { pepper },
      {
        purpose: 'password_reset',
        email: 'otp-lock@example.com',
      },
    );
    for (let i = 0; i < 4; i++) {
      const bad = await verifyAndConsume(
        db,
        { pepper },
        {
          purpose: 'password_reset',
          email: 'otp-lock@example.com',
          code: '000000',
        },
      );
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.error.reason).toBe('OTP_INVALID');
    }
    const locked = await verifyAndConsume(
      db,
      { pepper },
      {
        purpose: 'password_reset',
        email: 'otp-lock@example.com',
        code: '000000',
      },
    );
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.error.reason).toBe('OTP_LOCKED');
  });
});

describe.each<OtpPurpose>(['password_reset', 'signup_coach'])(
  '%s codes sent together',
  (purpose) => {
    const deps = { pepper };
    const challenge = async (label: string) => {
      const email = `${label}-${purpose}@example.com`;
      const { challengeId, code } = await createChallenge(db, deps, { purpose, email });
      const wrong = code === '000000' ? '000001' : '000000';
      const send = async (value: string) => {
        const result = await verifyAndConsume(db, deps, { purpose, email, code: value });
        return result.ok ? 'OK' : result.error.reason;
      };
      const saved = async () => {
        const [row] = await db
          .select({ attempts: s.otpChallenges.attempts, consumedAt: s.otpChallenges.consumedAt })
          .from(s.otpChallenges)
          .where(eq(s.otpChallenges.id, challengeId));
        return row;
      };
      return { code, wrong, send, saved };
    };

    it('counts each wrong code', async () => {
      const { wrong, send, saved } = await challenge('count');
      const answers = await Promise.all(Array.from({ length: 20 }, () => send(wrong)));
      expect(answers.filter((answer) => answer === 'OTP_INVALID')).toHaveLength(
        OTP_MAX_ATTEMPTS - 1,
      );
      expect(answers.filter((answer) => answer === 'OTP_LOCKED')).toHaveLength(
        20 - (OTP_MAX_ATTEMPTS - 1),
      );
      expect(await saved()).toEqual({ attempts: OTP_MAX_ATTEMPTS, consumedAt: null });
    });

    it('answers a right code after the last try like a wrong one', async () => {
      const { code, wrong, send, saved } = await challenge('late');
      const codes = [...Array.from({ length: OTP_MAX_ATTEMPTS }, () => wrong), code];
      const answers = await Promise.all(codes.map(send));
      expect(answers.at(-1)).toBe('OTP_LOCKED');
      expect(await saved()).toEqual({ attempts: OTP_MAX_ATTEMPTS, consumedAt: null });
    });

    it('accepts a right code once', async () => {
      const { code, send } = await challenge('once');
      const answers = await Promise.all(Array.from({ length: 10 }, () => send(code)));
      expect(answers.filter((answer) => answer === 'OK')).toHaveLength(1);
      expect(answers.filter((answer) => answer === 'OTP_NOT_FOUND')).toHaveLength(9);
    });
  },
);
