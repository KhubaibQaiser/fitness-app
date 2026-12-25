import { createHash, randomUUID } from 'node:crypto';
import { and, eq, isNull, lte, sql } from 'drizzle-orm';
import { routePath } from 'hono/route';
import { schema as s, type Db, type MarkSaved } from '@gymos/db';
import { type ReportError } from './error-reporter';
import { type AppContext } from './http';
import { logApiError } from './log-api-error';
import { problemBody, ProblemError, validationProblem } from './problems';
import { madeRequestId } from './request-id';

const MAX_KEY_LENGTH = 255;
const RETRY_AFTER_SECONDS = 2;

const t = s.idempotencyKeys;

export class ReplayedAnswer extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super('A stored answer is sent again');
  }

  toResponse(): Response {
    return new Response(JSON.stringify(this.body), {
      status: this.status,
      headers: {
        'content-type': this.status < 400 ? 'application/json' : 'application/problem+json',
        'x-idempotent-replay': 'true',
      },
    });
  }
}

const inProgress = (): ProblemError =>
  new ProblemError(
    409,
    'IDEMPOTENCY_IN_PROGRESS',
    'The first request is still running',
    undefined,
    undefined,
    RETRY_AFTER_SECONDS,
  );

const isKept = (error: unknown): error is ProblemError =>
  error instanceof ProblemError && error.status < 500 && error.status !== 429;

export type Idempotent = <T extends object>(
  c: AppContext,
  work: (markSaved?: MarkSaved) => Promise<T>,
  options?: { status?: 200 | 201; checkReplay?: (body: unknown) => Promise<void> },
) => Promise<T>;

export const createIdempotent =
  (db: Db, reportError: ReportError): Idempotent =>
  async (c, work, { status = 200, checkReplay } = {}) => {
    const key = c.req.header('idempotency-key');
    if (key === undefined) return work();
    if (key.length > MAX_KEY_LENGTH) {
      throw validationProblem([
        { path: ['idempotency-key'], message: `Must be at most ${MAX_KEY_LENGTH} characters` },
      ]);
    }

    const { orgId, userId } = c.get('principal');
    const requestHash = createHash('sha256')
      .update(`${c.req.path}:${await c.req.text()}`)
      .digest('hex');
    const claimId = randomUUID();
    const ofCaller = and(eq(t.orgId, orgId), eq(t.userId, userId), eq(t.key, key));
    const mine = and(ofCaller, eq(t.claimId, claimId));

    const claim = {
      requestHash,
      claimId,
      claimedUntil: sql`now() + interval '60 seconds'`,
      expiresAt: sql`now() + interval '24 hours'`,
    };
    const claimed = await db
      .insert(t)
      .values({ orgId, userId, key, ...claim })
      .onConflictDoUpdate({
        target: [t.orgId, t.userId, t.key],
        set: {
          ...claim,
          savedAt: null,
          responseStatus: null,
          responseBody: null,
          createdAt: sql`now()`,
        },
        setWhere: sql`${lte(t.expiresAt, sql`now()`)} or ${and(
          isNull(t.savedAt),
          isNull(t.responseStatus),
          lte(t.claimedUntil, sql`now()`),
          eq(t.requestHash, requestHash),
        )}`,
      })
      .returning({ claimId: t.claimId });

    if (claimed.length === 0) {
      const [stored] = await db.select().from(t).where(ofCaller).limit(1);
      if (stored === undefined) throw inProgress();
      if (stored.requestHash !== requestHash) {
        throw new ProblemError(
          422,
          'IDEMPOTENCY_CONFLICT',
          'This key was already used for another request',
        );
      }
      if (stored.responseStatus !== null) {
        if (stored.responseStatus < 400) await checkReplay?.(stored.responseBody);
        throw new ReplayedAnswer(stored.responseStatus, stored.responseBody);
      }
      if (stored.savedAt !== null) {
        throw new ProblemError(409, 'ALREADY_SAVED', 'This was already saved');
      }
      throw inProgress();
    }

    const markSaved: MarkSaved = async (tx) => {
      const marked = await tx
        .update(t)
        .set({ savedAt: sql`now()` })
        .where(and(mine, isNull(t.savedAt)))
        .returning({ claimId: t.claimId });
      if (marked.length === 0) throw inProgress();
    };

    const settle = async (
      note: string,
      write: () => Promise<unknown>,
      report: ReportError,
    ): Promise<void> => {
      try {
        await write();
      } catch (error) {
        report(error, {
          source: 'request',
          requestId: c.get('requestId'),
          requestIdMadeHere: madeRequestId(c.req.header('x-request-id'), c.get('requestId')),
          method: c.req.method,
          route: routePath(c),
          note,
        });
      }
    };
    const store = (responseStatus: number, responseBody: object, report: ReportError) =>
      settle(
        'idempotency: the answer was not stored',
        () => db.update(t).set({ responseStatus, responseBody }).where(mine),
        report,
      );

    let result;
    try {
      result = await work(markSaved);
    } catch (error) {
      if (isKept(error)) {
        await store(error.status, problemBody(c, error), logApiError);
      } else {
        await settle(
          'idempotency: the claim was not released',
          () => db.delete(t).where(and(mine, isNull(t.savedAt))),
          logApiError,
        );
      }
      throw error;
    }
    await store(status, result, reportError);
    return result;
  };
