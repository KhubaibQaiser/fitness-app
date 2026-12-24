import { z } from 'zod';
import { emailFromError } from '@gymos/modules/identity';

const settingsSchema = z.object({
  DATABASE_URL: z.string().min(1),
  /**
   * HS256 secret for short-lived access JWTs (≥32 bytes).
   * Generate: `openssl rand -hex 32`
   */
  JWT_ACCESS_SECRET: z.string().min(32, 'use at least 256 bits: openssl rand -hex 32'),
  /**
   * Pepper mixed into OTP code hashes. Generate: `openssl rand -hex 32`
   * Optional locally (dev uses a fixed fallback); required when NODE_ENV=production.
   */
  OTP_PEPPER: z.string().min(32).optional(),
  /** Resend API key — optional locally (OTP logged to stdout); required in production. */
  RESEND_API_KEY: z.string().min(1).optional(),
  /**
   * From address for OTP emails.
   * Required whenever Resend is used. Must be a verified custom domain
   * (the mailbox need not exist). Never `resend.dev`.
   */
  EMAIL_FROM: z.string().min(3).optional(),
  TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /**
   * Seed-only password for the pilot coach (`coach@pilot.local`).
   * Required at seed time; not used at runtime after the hash is stored.
   */
  PILOT_COACH_PASSWORD: z.string().min(12).optional(),
  TENANT_MANIFEST_PATH: z.string().min(1),
  WEB_ORIGIN: z
    .url({ protocol: /^https?$/, abort: true })
    .refine((value) => new URL(value).origin === value, {
      error: 'use only the address, with no slash at the end: https://app.example.com',
    })
    .optional(),
  /** Bearer secret for /internal/cron/*; when unset the cron route returns 404. */
  CRON_SECRET: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().min(16, 'use at least 16 characters').optional(),
  ),
  TENANT_TIMEZONE: z.string().min(1).default('Asia/Karachi'),
  AI_MODE: z.enum(['local', 'fallback', 'hosted']).default('fallback'),
  AI_BASE_URL: z.url().optional(),
  AI_MODEL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_ADAPTER_VERSION: z.string().min(1).optional(),
  PORT: z.coerce.number().int().positive().default(8080),
  /** Set by Vercel at runtime (`1`); selects the client-IP header (see client-ip.ts). */
  VERCEL: z.string().optional(),
});

export type Env = z.infer<typeof settingsSchema>;

const willSendViaResend = (env: Pick<Env, 'NODE_ENV' | 'RESEND_API_KEY'>): boolean =>
  env.NODE_ENV === 'production' ||
  (env.RESEND_API_KEY !== undefined && env.RESEND_API_KEY.length > 0);

const envSchema = settingsSchema.superRefine((env, ctx) => {
  const refuse = (setting: keyof Env, message: string): void => {
    ctx.addIssue({ code: 'custom', path: [setting], message });
  };
  if (env.NODE_ENV === 'production') {
    if (env.OTP_PEPPER === undefined) {
      refuse('OTP_PEPPER', 'OTP_PEPPER is required when NODE_ENV=production');
    }
    if (env.RESEND_API_KEY === undefined) {
      refuse('RESEND_API_KEY', 'RESEND_API_KEY is required when NODE_ENV=production');
    }
    if (env.WEB_ORIGIN === undefined) {
      refuse('WEB_ORIGIN', 'WEB_ORIGIN is required when NODE_ENV=production');
    }
  }
  const checksHumans =
    env.NODE_ENV === 'production' ||
    env.TURNSTILE_SITE_KEY !== undefined ||
    env.TURNSTILE_SECRET_KEY !== undefined;
  if (checksHumans) {
    for (const setting of ['TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY'] as const) {
      if (env[setting] === undefined)
        refuse(setting, `${setting} is required in production, and wherever the other key is set`);
    }
  }
  if (willSendViaResend(env)) {
    const fromError = emailFromError(env.EMAIL_FROM);
    if (fromError !== undefined) refuse('EMAIL_FROM', fromError);
  }
});

export const loadEnv = (source: Record<string, string | undefined>): Env => envSchema.parse(source);

/**
 * Resolve the Resend From address. Required (and must not be resend.dev)
 * whenever we actually send via Resend — production, or any env with an API key.
 */
export const resolveEmailFrom = (
  env: Pick<Env, 'EMAIL_FROM' | 'NODE_ENV' | 'RESEND_API_KEY'>,
): string => {
  if (willSendViaResend(env)) {
    const fromError = emailFromError(env.EMAIL_FROM);
    if (fromError !== undefined) {
      throw new Error(fromError);
    }
    if (env.EMAIL_FROM === undefined) {
      throw new Error('EMAIL_FROM is required when sending mail via Resend');
    }
    return env.EMAIL_FROM;
  }
  return env.EMAIL_FROM ?? 'GymOS <dev@localhost>';
};

/** Resolve OTP pepper — fixed local fallback so pglite/dev works without .env. */
export const resolveOtpPepper = (env: Pick<Env, 'OTP_PEPPER' | 'NODE_ENV'>): string => {
  if (env.OTP_PEPPER !== undefined) return env.OTP_PEPPER;
  if (env.NODE_ENV === 'production') {
    throw new Error('OTP_PEPPER is required when NODE_ENV=production');
  }
  return 'dev-otp-pepper-not-for-production-use!!';
};
