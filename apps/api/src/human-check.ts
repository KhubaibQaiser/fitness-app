import { z } from 'zod';
import { nameAndCode } from '@gymos/db';

export type HumanAction = 'signup' | 'forgot' | 'signin';
export type HumanVerdict = 'passed' | 'refused' | 'unavailable';
export type HumanCheck = (token: string, action: HumanAction) => Promise<HumanVerdict>;

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SITEVERIFY_TIMEOUT_MS = 5000;
const TOKEN_ERRORS: ReadonlySet<string> = new Set([
  'missing-input-response',
  'invalid-input-response',
  'timeout-or-duplicate',
]);
const answerSchema = z.object({
  success: z.boolean(),
  action: z.string().optional(),
  'error-codes': z.array(z.string()).default([]),
});

export const createHumanCheck =
  ({
    secret,
    live,
    fetcher = fetch,
  }: {
    secret: string;
    live: boolean;
    fetcher?: typeof fetch;
  }): HumanCheck =>
  async (token, action) => {
    const unavailable = (detail: object): HumanVerdict => {
      console.error('[auth.humanCheck] failed', {
        operation: 'auth.humanCheck',
        action,
        ...detail,
      });
      return 'unavailable';
    };
    try {
      const response = await fetcher(SITEVERIFY_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ secret, response: token }),
        signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
      });
      const answer = answerSchema.parse(await response.json());
      if (answer.success) {
        const testKey = !live && answer.action === undefined;
        return testKey || answer.action === action ? 'passed' : 'refused';
      }
      const codes = answer['error-codes'];
      return codes.length > 0 && codes.every((code) => TOKEN_ERRORS.has(code))
        ? 'refused'
        : unavailable({ codes });
    } catch (cause) {
      return unavailable({ cause: nameAndCode(cause) });
    }
  };
