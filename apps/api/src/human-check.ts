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
  hostname: z.string().optional(),
  'error-codes': z.array(z.string()).default([]),
});

export const createHumanCheck =
  ({
    secret,
    live,
    webOrigin,
    fetcher = fetch,
  }: {
    secret: string;
    live: boolean;
    webOrigin?: string | undefined;
    fetcher?: typeof fetch;
  }): HumanCheck =>
  async (token, action) => {
    const logged = (verdict: HumanVerdict, detail: object): HumanVerdict => {
      console.error('[auth.humanCheck] failed', {
        operation: 'auth.humanCheck',
        action,
        ...detail,
      });
      return verdict;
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
        const { hostname } = answer;
        if (!live)
          return answer.action === undefined || answer.action === action ? 'passed' : 'refused';
        if (webOrigin === undefined || hostname !== new URL(webOrigin).hostname)
          return logged('refused', { hostname });
        return answer.action === action ? 'passed' : 'refused';
      }
      const codes = answer['error-codes'];
      return codes.length > 0 && codes.every((code) => TOKEN_ERRORS.has(code))
        ? 'refused'
        : logged('unavailable', { codes });
    } catch (cause) {
      return logged('unavailable', { cause: nameAndCode(cause) });
    }
  };
