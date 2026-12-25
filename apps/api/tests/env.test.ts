import { describe, expect, it } from 'vitest';
import { loadEnv, resolveEmailFrom } from '../src/env';

const base = {
  DATABASE_URL: 'postgres://gymos:gymos@localhost:5432/gymos',
  JWT_ACCESS_SECRET: 'a-test-jwt-access-secret-that-is-long-enough',
  TENANT_MANIFEST_PATH: '../../infra/tenants/pilot.json',
};

const productionOk = {
  ...base,
  NODE_ENV: 'production' as const,
  OTP_PEPPER: 'test-otp-pepper-at-least-32-characters!!',
  RESEND_API_KEY: 're_test',
  TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
  EMAIL_FROM: 'GymOS <onboarding@khubaibqaiesr.com>',
  WEB_ORIGIN: 'https://web.gymos.test',
};

describe('loadEnv production mail config', () => {
  it('accepts a verified custom From domain', () => {
    const env = loadEnv(productionOk);
    expect(env.EMAIL_FROM).toBe('GymOS <onboarding@khubaibqaiesr.com>');
    expect(resolveEmailFrom(env)).toBe('GymOS <onboarding@khubaibqaiesr.com>');
  });

  it('refuses resend.dev as EMAIL_FROM', () => {
    expect(() => loadEnv({ ...productionOk, EMAIL_FROM: 'GymOS <onboarding@resend.dev>' })).toThrow(
      /verified custom domain/,
    );
  });

  it('requires EMAIL_FROM', () => {
    expect(() => loadEnv({ ...productionOk, EMAIL_FROM: undefined })).toThrow(
      /EMAIL_FROM is required/,
    );
  });

  it('requires RESEND_API_KEY', () => {
    expect(() => loadEnv({ ...productionOk, RESEND_API_KEY: undefined })).toThrow(
      /RESEND_API_KEY is required/,
    );
  });
});

describe('loadEnv names the setting that is wrong', () => {
  it.each([
    'OTP_PEPPER',
    'RESEND_API_KEY',
    'EMAIL_FROM',
    'TURNSTILE_SITE_KEY',
    'TURNSTILE_SECRET_KEY',
    'WEB_ORIGIN',
  ])('%s', (name) => {
    expect(() => loadEnv({ ...productionOk, [name]: undefined })).toThrow(
      expect.objectContaining({
        issues: [expect.objectContaining({ path: [name] })],
      }) as Error,
    );
  });
});

it('takes both Turnstile keys or neither outside production', () => {
  expect(loadEnv(base).TURNSTILE_SECRET_KEY).toBeUndefined();
  expect(() => loadEnv({ ...base, TURNSTILE_SITE_KEY: 'k' })).toThrow(/TURNSTILE_SECRET_KEY/);
  expect(() => loadEnv({ ...base, TURNSTILE_SECRET_KEY: 'k' })).toThrow(/TURNSTILE_SITE_KEY/);
});

describe('WEB_ORIGIN', () => {
  it.each(['web.gymos.test', 'https://web.gymos.test/', 'https://web.gymos.test/login'])(
    'refuses %s, which is not a bare address',
    (value) => {
      expect(() => loadEnv({ ...productionOk, WEB_ORIGIN: value })).toThrow(/WEB_ORIGIN/);
    },
  );

  it('may be left out locally', () => {
    expect(loadEnv(base).WEB_ORIGIN).toBeUndefined();
  });
});

describe('resolveEmailFrom', () => {
  it('does not require EMAIL_FROM when Resend is unused', () => {
    const env = loadEnv(base);
    expect(resolveEmailFrom(env)).toBe('GymOS <dev@localhost>');
  });

  it('refuses resend.dev as soon as an API key is set', () => {
    expect(() =>
      loadEnv({
        ...base,
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'GymOS <onboarding@resend.dev>',
      }),
    ).toThrow(/verified custom domain/);
  });
});

describe('loadEnv CRON_SECRET', () => {
  it('treats an empty CRON_SECRET as unset instead of failing boot', () => {
    expect(loadEnv({ ...base, CRON_SECRET: '' }).CRON_SECRET).toBeUndefined();
  });

  it('rejects a short CRON_SECRET', () => {
    expect(() => loadEnv({ ...base, CRON_SECRET: 'short' })).toThrow(/at least 16/);
  });
});
