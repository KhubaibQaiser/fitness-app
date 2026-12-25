import { createHash } from 'node:crypto';
import { createRoute, z } from '@hono/zod-openapi';
import { CURRENCY_CODES, getManifestBySlug } from '@gymos/modules/tenancy';
import { json, type GymosApp } from '../http';
import { type RouteBind } from '../route-bind';
import * as dto from '../schemas';
import { etagMatches } from './today';

const cacheHeaders = z.object({
  etag: z.string().openapi({ description: 'Strong ETag of the body' }),
  'cache-control': z.string().openapi({ description: 'public, max-age=300' }),
});

/** Public (no sign-in): the app reads it before login. */
export const registerConfigRoutes = (app: GymosApp, bind: RouteBind): void => {
  const { db, bootstrapManifest, env } = bind;
  app.openapi(
    createRoute({
      method: 'get',
      path: '/v1/config/public',
      operationId: 'getPublicConfig',
      request: {
        query: z.object({
          slug: z.string().optional().openapi({
            description: "The tenant's slug; absent or unknown serves the bootstrap manifest.",
          }),
        }),
        headers: z.object({ 'if-none-match': z.string().optional() }),
      },
      responses: {
        200: {
          description: "The tenant's branding, terminology, locales and units",
          headers: cacheHeaders,
          ...json(dto.publicConfigResponse),
        },
        304: { description: 'Nothing changed since If-None-Match', headers: cacheHeaders },
      },
    }),
    async (c) => {
      const { slug } = c.req.valid('query');
      const fromRegistry =
        slug !== undefined && slug.length > 0 ? await getManifestBySlug(db, slug) : null;
      const manifest = fromRegistry ?? bootstrapManifest;
      const body = {
        appName: manifest.branding.appName,
        colors: manifest.branding.colors,
        radius: manifest.branding.radius,
        terminology: manifest.terminology,
        locales: manifest.locales,
        units: manifest.units,
        unitPrefs: manifest.unitPrefs,
        defaultCountry: manifest.defaultCountry,
        currency: manifest.currency,
        currencies: [...CURRENCY_CODES],
        ...(env.TURNSTILE_SITE_KEY !== undefined
          ? { turnstileSiteKey: env.TURNSTILE_SITE_KEY }
          : {}),
        ...(manifest.nutrition !== undefined ? { nutrition: manifest.nutrition } : {}),
      };
      // The tag hashes the body c.json sends, so it changes exactly when the body does.
      const digest = createHash('sha256').update(JSON.stringify(body)).digest('base64url');
      const etag = `"${digest.slice(0, 27)}"`;
      c.header('etag', etag);
      // 300 s is usePublicConfig's staleTime. The body depends only on the URL (the slug), never
      // on a cookie, so shared caches may keep it.
      c.header('cache-control', 'public, max-age=300');
      if (etagMatches(c.req.valid('header')['if-none-match'], etag)) return c.body(null, 304);
      return c.json(body, 200);
    },
  );
};
