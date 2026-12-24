import { createHash } from 'node:crypto';
import { OpenAPIHono } from '@hono/zod-openapi';
import { and, eq, sql } from 'drizzle-orm';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { matchedRoutes, routePath } from 'hono/route';
import { type AiConfig } from '@gymos/ai';
import { schema as s } from '@gymos/db';
import {
  createEmailSender,
  NoLiveAccountError,
  resolvePrincipal,
  revokeAllSessionsForUser,
  type Principal,
} from '@gymos/modules/identity';
import { getManifestForOrg } from '@gymos/modules/tenancy';
import { type AppDeps } from './app-deps';
import {
  clearAuthCookies,
  setAccessCookie,
  setHintCookie,
  setRefreshCookie,
  wantsBodyTokens,
} from './auth-cookies';
import { issueAccessToken } from './auth/jwt';
import { createAuthMiddleware, createCrossSiteGuard, PUBLIC_PATHS } from './auth/middleware';
import { createClientIpResolver } from './client-ip';
import { resolveEmailFrom, resolveOtpPepper } from './env';
import { type AppContext, type GymosVars } from './http';
import { createHumanCheck } from './human-check';
import { logApiError } from './log-api-error';
import { noStoreByDefault } from './no-store';
import { refuseNullCharacters } from './null-characters';
import { isDatabaseTimeout, ProblemError, problemResponse, validationProblem } from './problems';
import { createAccountLimiter, createDbRateLimiter, createFailureCounter } from './rate-limit';
import { asCoach, authorize, authorizeClient, requireCoachId } from './rbac-http';
import { resolveRequestId } from './request-id';
import { type RouteBind } from './route-bind';
import { registerAuthRoutes } from './routes/auth';
import { registerCheckInRoutes } from './routes/check-ins';
import { registerClientRoutes } from './routes/clients';
import { registerCoachInstructionsRoutes } from './routes/coach-instructions';
import { registerConfigRoutes } from './routes/config';
import { registerCronRoutes } from './routes/cron';
import { registerIntakeDraftRoutes } from './routes/intake-drafts';
import { meResponse, registerMeRoutes } from './routes/me';
import { registerNotificationRoutes } from './routes/notifications';
import { registerPasswordRoutes } from './routes/password';
import { registerPlanRoutes } from './routes/plans';
import { registerProgressRoutes } from './routes/progress';
import { registerTodayRoutes } from './routes/today';
import { registerVitalsGoalRoutes } from './routes/vitals-goals';

export type { AppDeps } from './app-deps';

const PUBLIC_BODY_LIMIT_BYTES = 16 * 1024;
const SIGNED_IN_BODY_LIMIT_BYTES = 2_250_000;

export const buildApp = ({
  db,
  manifest: bootstrapManifest,
  env,
  mail: mailOverride,
  humanCheck: humanCheckOverride,
}: AppDeps) => {
  const resolveTenantManifest = async (principal: Principal) => {
    try {
      return await getManifestForOrg(db, principal.orgId);
    } catch {
      return bootstrapManifest;
    }
  };

  const resolveAiConfig = (tenant: Awaited<ReturnType<typeof resolveTenantManifest>>): AiConfig => {
    const flags = tenant.aiConfig.featureFlags;
    const canaryVersion = tenant.aiConfig.promptVersionCanary;
    const canaryPct = tenant.aiConfig.promptCanaryPercent ?? 0;
    const useCanary =
      canaryVersion !== undefined && canaryPct > 0 && Math.random() * 100 < canaryPct;
    return {
      mode: flags?.aiMode ?? env.AI_MODE,
      verbosity: tenant.aiConfig.verbosity,
      ...(env.AI_BASE_URL !== undefined ? { baseUrl: env.AI_BASE_URL } : {}),
      ...(env.AI_MODEL !== undefined ? { model: env.AI_MODEL } : {}),
      ...(env.AI_API_KEY !== undefined ? { apiKey: env.AI_API_KEY } : {}),
      ...(env.AI_ADAPTER_VERSION !== undefined ? { adapterVersion: env.AI_ADAPTER_VERSION } : {}),
      ...(flags?.adapterVersion !== undefined ? { adapterVersion: flags.adapterVersion } : {}),
      ...(flags?.promptVersion !== undefined ? { promptVersion: flags.promptVersion } : {}),
      ...(useCanary ? { promptVersion: canaryVersion } : {}),
      ...(tenant.aiConfig.promptPackId !== undefined
        ? { promptPackId: tenant.aiConfig.promptPackId }
        : { promptPackId: tenant.aiConfig.cuisineContext }),
    };
  };

  const loginLimiter = createDbRateLimiter(db, 10, 60_000);
  const loginAccountLimiter = createAccountLimiter(db);
  const loginFailures = createFailureCounter(db);
  const humanCheck =
    humanCheckOverride ??
    (env.TURNSTILE_SECRET_KEY === undefined
      ? null
      : createHumanCheck({
          secret: env.TURNSTILE_SECRET_KEY,
          live: env.NODE_ENV === 'production',
          webOrigin: env.WEB_ORIGIN,
        }));
  // Callers with no trusted IP share this cap per route instead of a per-IP bucket.
  const unattributedLimiter = createDbRateLimiter(db, 60, 60_000);
  const signupIpLimiter = createDbRateLimiter(db, 5, 15 * 60_000);
  const signupEmailLimiter = createDbRateLimiter(db, 3, 15 * 60_000);
  const forgotIpLimiter = createDbRateLimiter(db, 5, 15 * 60_000);
  const forgotEmailLimiter = createDbRateLimiter(db, 3, 60 * 60_000);
  const confirmIpLimiter = createDbRateLimiter(db, 10, 15 * 60_000);

  const otpPepper = resolveOtpPepper({
    OTP_PEPPER: env.OTP_PEPPER,
    NODE_ENV: env.NODE_ENV ?? 'development',
  });
  const mail =
    mailOverride ??
    createEmailSender({
      apiKey: env.RESEND_API_KEY,
      from: resolveEmailFrom({
        EMAIL_FROM: env.EMAIL_FROM,
        RESEND_API_KEY: env.RESEND_API_KEY,
        NODE_ENV: env.NODE_ENV ?? 'development',
      }),
      requireDelivery: (env.NODE_ENV ?? 'development') === 'production',
    });
  const otpDeps = { pepper: otpPepper };
  const signupDeps = { ...otpDeps, mail };
  const resetDeps = { ...otpDeps, mail };

  const clientIp = createClientIpResolver(env);

  const app = new OpenAPIHono<{ Variables: GymosVars }>({
    // Thrown, so onError answers it like every other problem.
    defaultHook: (result) => {
      if (!result.success) throw validationProblem(result.error.issues);
    },
  });

  app.use('*', async (c, next) => {
    c.set('requestId', resolveRequestId(c.req.header('x-request-id')));
    await next();
    c.header('x-request-id', c.get('requestId'));
    c.header('x-content-type-options', 'nosniff');
  });

  app.use('/v1/*', noStoreByDefault);

  app.onError(async (error, c) => {
    if (error instanceof NoLiveAccountError) {
      await revokeAllSessionsForUser(db, error.userId);
      if (c.req.path === '/v1/auth/refresh') clearAuthCookies(c);
      return problemResponse(c, 401, 'AUTH_REQUIRED', 'Session expired. Please sign in again');
    }
    if (error instanceof ProblemError) {
      return problemResponse(
        c,
        error.status,
        error.code,
        error.title,
        error.detail,
        undefined,
        error.errors,
      );
    }
    if (error instanceof HTTPException && error.status === 400) {
      return problemResponse(c, 400, 'MALFORMED_BODY', 'The request body could not be read');
    }
    if (error instanceof HTTPException && error.status === 415) {
      return problemResponse(c, 415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the request body as JSON');
    }
    const response = isDatabaseTimeout(error)
      ? problemResponse(c, 503, 'DATABASE_TIMEOUT', 'This took too long. Try again')
      : problemResponse(c, 500, 'INTERNAL', 'Something went wrong on our side');
    const handlerRoute = matchedRoutes(c)
      .slice(c.req.routeIndex)
      .find((route) => !route.path.includes('*'))?.path;
    logApiError(error, {
      source: 'request',
      requestId: c.get('requestId'),
      method: c.req.method,
      route: handlerRoute ?? routePath(c),
      status: response.status,
    });
    return response;
  });

  app.notFound((c) => problemResponse(c, 404, 'NOT_FOUND', 'Not found'));

  app.get('/health/live', (c) => c.json({ status: 'live' }));

  app.get('/health/ready', async (c) => {
    try {
      await db.execute(sql`select 1`);
      return c.json({ status: 'ready' });
    } catch (error) {
      logApiError(error, {
        source: 'request',
        requestId: c.get('requestId'),
        method: c.req.method,
        route: c.req.path,
        status: 500,
      });
      return problemResponse(c, 500, 'NOT_READY', 'Database unreachable');
    }
  });

  const respondWithTokens = async (
    c: AppContext,
    userId: string,
    session: { sessionId: string; refreshToken: string; expiresAt: string },
  ) => {
    const principal = await resolvePrincipal(db, userId);
    const tenant = await resolveTenantManifest(principal);
    const now = Date.now();
    const { token, expiresIn } = await issueAccessToken(
      {
        sub: principal.userId,
        sid: session.sessionId,
        orgId: principal.orgId,
        outletId: principal.outletId,
        roles: [...principal.actor.roles],
      },
      env.JWT_ACCESS_SECRET,
      now,
    );
    const sessionExpMs = Date.parse(session.expiresAt);
    const maxAgeSec = Math.max(60, Math.floor((sessionExpMs - now) / 1000));
    setRefreshCookie(c, session.refreshToken, maxAgeSec);
    setAccessCookie(c, token);
    setHintCookie(
      c,
      Math.floor(now / 1000) + expiresIn,
      Math.floor(sessionExpMs / 1000),
      maxAgeSec,
    );
    const me = meResponse(principal, tenant);
    return c.json(
      wantsBodyTokens(c)
        ? { accessToken: token, expiresIn, refreshToken: session.refreshToken, me }
        : { expiresIn, me },
    );
  };

  const bind: RouteBind = {
    db,
    env,
    bootstrapManifest,
    resolveTenantManifest,
    resolveAiConfig,
    authorize,
    authorizeClient: (c, action, clientId) => authorizeClient(db, c, action, clientId),
    asCoach,
    requireCoachId,
    respondWithTokens,
    clientIp,
    loginLimiter,
    loginAccountLimiter,
    loginFailures,
    humanCheck,
    unattributedLimiter,
    signupIpLimiter,
    signupEmailLimiter,
    forgotIpLimiter,
    forgotEmailLimiter,
    confirmIpLimiter,
    otpDeps,
    signupDeps,
    resetDeps,
  };

  const limitBody = (maxSize: number) =>
    bodyLimit({
      maxSize,
      onError: (c) => problemResponse(c, 413, 'BODY_TOO_LARGE', 'The request is too large'),
    });
  const limitPublicBody = limitBody(PUBLIC_BODY_LIMIT_BYTES);
  const refuseCrossSite = createCrossSiteGuard(env);
  for (const publicPath of PUBLIC_PATHS) {
    app.use(publicPath, refuseCrossSite, limitPublicBody, refuseNullCharacters);
  }

  registerConfigRoutes(app, bind);
  registerAuthRoutes(app, bind);

  app.use('/v1/*', createAuthMiddleware(db, env));

  app.use('/v1/*', limitBody(SIGNED_IN_BODY_LIMIT_BYTES), refuseNullCharacters);

  registerPasswordRoutes(app, bind);

  app.use('/v1/*', async (c: AppContext, next) => {
    if (c.req.method !== 'POST' && c.req.method !== 'PUT') return next();
    const key = c.req.header('idempotency-key');
    if (key === undefined || PUBLIC_PATHS.has(c.req.path)) return next();
    const { orgId, userId } = c.get('principal');
    const bodyText = await c.req.raw.clone().text();
    const requestHash = createHash('sha256').update(`${c.req.path}:${bodyText}`).digest('hex');
    const [existing] = await db
      .select()
      .from(s.idempotencyKeys)
      .where(
        and(
          eq(s.idempotencyKeys.orgId, orgId),
          eq(s.idempotencyKeys.userId, userId),
          eq(s.idempotencyKeys.key, key),
        ),
      )
      .limit(1);
    if (existing) {
      if (existing.requestHash !== requestHash) {
        return problemResponse(c, 409, 'IDEMPOTENCY_CONFLICT', 'Same key, different request body');
      }
      return c.body(JSON.stringify(existing.responseBody), existing.responseStatus as 200, {
        'content-type': 'application/json',
        'x-idempotent-replay': 'true',
      });
    }
    await next();
    const { status } = c.res;
    if (
      status < 500 &&
      status !== 429 &&
      c.res.headers.get('content-type')?.includes('json') === true
    ) {
      const responseBody: unknown = await c.res
        .clone()
        .json()
        .catch(() => null);
      await db
        .insert(s.idempotencyKeys)
        .values({
          orgId,
          userId,
          key,
          requestHash,
          responseStatus: c.res.status,
          responseBody,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        })
        .onConflictDoNothing();
    }
  });

  registerMeRoutes(app, bind);
  registerNotificationRoutes(app, bind);
  registerClientRoutes(app, bind);
  registerIntakeDraftRoutes(app, bind);
  registerVitalsGoalRoutes(app, bind);
  registerCheckInRoutes(app, bind);
  registerPlanRoutes(app, bind);
  registerProgressRoutes(app, bind);
  registerCoachInstructionsRoutes(app, bind);
  registerTodayRoutes(app, bind);
  registerCronRoutes(app, bind);

  app.doc('/openapi.json', {
    openapi: '3.1.0',
    info: { title: 'GymOS Pilot API', version: '1.0.0' },
  });

  return app;
};

export type App = ReturnType<typeof buildApp>;
