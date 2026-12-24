import { changePassword } from '@gymos/modules/identity';
import { type AppContext, type GymosApp } from '../http';
import { ProblemError, problemResponse, validationProblem } from '../problems';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';

type Outcome = 'changed' | 'limited' | 'no_password' | 'session_ended' | 'wrong_current';

const logAttempt = (c: AppContext, outcome: Outcome, sessionsEnded?: number): void => {
  console.info(
    JSON.stringify({
      event: 'password_change',
      outcome,
      userId: c.get('principal').userId,
      requestId: c.get('requestId'),
      sessionsEnded,
    }),
  );
};

const readJson = async (c: AppContext): Promise<unknown> => {
  try {
    return await c.req.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ProblemError(422, 'VALIDATION_FAILED', 'The request body is not valid JSON');
    }
    throw error;
  }
};

export const registerPasswordRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, respondWithTokens, clientIp, loginAccountLimiter } = bind;

  app.post('/v1/auth/password/change', async (c) => {
    const parsed = dto.changePasswordBody.safeParse(await readJson(c));
    if (!parsed.success) throw validationProblem(parsed.error.issues);

    const { userId, orgId } = c.get('principal');
    const limiterKey = `password-change:account:${userId}`;
    const attempt = await loginAccountLimiter.attempt(limiterKey);
    if (!attempt.ok) {
      logAttempt(c, 'limited');
      return problemResponse(
        c,
        429,
        'RATE_LIMITED',
        'Too many attempts. Try again later',
        undefined,
        attempt.retryAfterSeconds,
      );
    }

    const result = await changePassword(
      db,
      { userId, orgId, sessionId: c.get('sessionId'), ...parsed.data },
      { userAgent: c.req.header('user-agent'), ip: clientIp(c) ?? undefined },
    );
    if (!result.ok) {
      switch (result.error.reason) {
        case 'WRONG_CURRENT_PASSWORD':
          logAttempt(c, 'wrong_current');
          return problemResponse(
            c,
            422,
            'WRONG_CURRENT_PASSWORD',
            'The current password is incorrect',
            undefined,
            undefined,
            [{ pointer: '#/currentPassword', detail: 'Incorrect password' }],
          );
        case 'NO_PASSWORD':
          logAttempt(c, 'no_password');
          return problemResponse(c, 409, 'NO_PASSWORD', 'This account has no password to change');
        case 'SESSION_ENDED':
          logAttempt(c, 'session_ended');
          return problemResponse(c, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
      }
    }

    logAttempt(c, 'changed', result.value.sessionsEnded);
    await loginAccountLimiter.reset(limiterKey);
    return respondWithTokens(c, userId, result.value.session);
  });
};
