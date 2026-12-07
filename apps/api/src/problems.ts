import { type Context } from 'hono';

type ProblemStatus = 400 | 401 | 403 | 404 | 409 | 410 | 422 | 429 | 500;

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
  ) {
    super(`${code}: ${title}`);
  }
}

export const problemResponse = (
  c: Context,
  status: ProblemStatus,
  code: string,
  title: string,
  detail?: string,
  /** Whole seconds to wait: sent in the body and as the `Retry-After` header. */
  retryAfterSeconds?: number,
): Response => {
  const requestId: unknown = c.get('requestId');
  const body = {
    type: `https://gymos.app/problems/${code.toLowerCase().replaceAll('_', '-')}`,
    title,
    status,
    code,
    ...(detail !== undefined ? { detail } : {}),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    ...(typeof requestId === 'string' ? { requestId } : {}),
  };
  return c.body(JSON.stringify(body), status, {
    'content-type': 'application/problem+json',
    ...(retryAfterSeconds !== undefined ? { 'retry-after': String(retryAfterSeconds) } : {}),
  });
};

/** A 422 for a request that failed validation; the detail lists each issue as `path: message`. */
export const validationProblem = (
  issues: readonly { path: PropertyKey[]; message: string }[],
  title = 'Request validation failed',
): ProblemError =>
  new ProblemError(
    422,
    'VALIDATION_FAILED',
    title,
    issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
  );
