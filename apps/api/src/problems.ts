import { type Context } from 'hono';

/** One failing field of a validation problem (RFC 9457 section 3, an extension member). */
export type ProblemFieldError = { pointer: string; detail: string };

type ProblemStatus = 400 | 401 | 403 | 404 | 409 | 410 | 413 | 415 | 422 | 429 | 500 | 503;

/**
 * RFC 9457-shaped error. Handlers THROW this; the app-level onError maps it
 * to an application/problem+json response — so typed route handlers only
 * ever return their declared success shape.
 */
export class ProblemError extends Error {
  constructor(
    readonly status: ProblemStatus,
    readonly code: string,
    readonly title: string,
    readonly detail?: string,
    readonly errors?: readonly ProblemFieldError[],
    readonly retryAfterSeconds?: number,
  ) {
    super(`${code}: ${title}`);
  }
}

const STOPPED_BY_A_TIME_LIMIT = new Set(['55P03', '57014']);

export const isDatabaseTimeout = (error: unknown): boolean => {
  if (!(error instanceof Error)) return false;
  if ('code' in error && STOPPED_BY_A_TIME_LIMIT.has(String(error.code))) return true;
  return isDatabaseTimeout(error.cause);
};

const problemIdentity = (status: ProblemStatus, code: string, title: string) => ({
  type: `https://gymos.app/problems/${code.toLowerCase().replaceAll('_', '-')}`,
  title,
  status,
  code,
});

export const problemWithoutContext = (
  status: ProblemStatus,
  code: string,
  title: string,
): Response =>
  new Response(JSON.stringify(problemIdentity(status, code, title)), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  });

export const problemBody = (c: Context, error: ProblemError) => {
  const requestId: unknown = c.get('requestId');
  return {
    ...problemIdentity(error.status, error.code, error.title),
    ...(error.detail !== undefined ? { detail: error.detail } : {}),
    ...(error.retryAfterSeconds !== undefined
      ? { retryAfterSeconds: error.retryAfterSeconds }
      : {}),
    ...(error.errors !== undefined ? { errors: error.errors } : {}),
    ...(typeof requestId === 'string' ? { requestId } : {}),
  };
};

export const problemErrorResponse = (c: Context, error: ProblemError): Response =>
  c.body(JSON.stringify(problemBody(c, error)), error.status, {
    'content-type': 'application/problem+json',
    ...(error.retryAfterSeconds !== undefined
      ? { 'retry-after': String(error.retryAfterSeconds) }
      : {}),
  });

export const problemResponse = (
  c: Context,
  status: ProblemStatus,
  code: string,
  title: string,
  detail?: string,
  /** Whole seconds to wait: sent in the body and as the `Retry-After` header. */
  retryAfterSeconds?: number,
  errors?: readonly ProblemFieldError[],
): Response =>
  problemErrorResponse(c, new ProblemError(status, code, title, detail, errors, retryAfterSeconds));

/** A JSON pointer (RFC 6901) in URI fragment form to the field an issue's path names: `#/clientId`, `#/a/0/b`. */
const pointerOf = (path: readonly PropertyKey[]): string =>
  path.length === 0
    ? '#'
    : `#/${path.map((k) => String(k).replaceAll('~', '~0').replaceAll('/', '~1')).join('/')}`;

/**
 * A 422 for a request that failed validation. `detail` lists each issue as `path: message` for people; `errors`
 * names each failing field by JSON pointer, which is what a client matches on (RFC 9457 section 3).
 */
export const validationProblem = (
  issues: readonly { path: PropertyKey[]; message: string }[],
  title = 'Request validation failed',
): ProblemError =>
  new ProblemError(
    422,
    'VALIDATION_FAILED',
    title,
    issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    issues.map((i) => ({ pointer: pointerOf(i.path), detail: i.message })),
  );

export const unknownFoodRuleCode = (code: string): string => `Unknown food rule code "${code}"`;

const TARGET_WEIGHT_TOO_LOW = 'The target weight is dangerously low for this height';

export const targetWeightTooLow = (path: readonly string[]): ProblemError =>
  new ProblemError(422, 'TARGET_WEIGHT_TOO_LOW', TARGET_WEIGHT_TOO_LOW, TARGET_WEIGHT_TOO_LOW, [
    { pointer: pointerOf(path), detail: TARGET_WEIGHT_TOO_LOW },
  ]);

export const foodRulesChanged = (): ProblemError =>
  new ProblemError(
    409,
    'FOOD_RULES_CHANGED',
    "The client's food rules changed while the plan was being made. Try again",
  );

export const planChanged = (): ProblemError =>
  new ProblemError(409, 'PLAN_CHANGED', 'This plan was changed somewhere else');
