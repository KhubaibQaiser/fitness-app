import { getRequestListener } from '@hono/node-server';
import { logApiError } from './log-api-error';
import { GET } from './vercel';

const describeDatabaseUrl = (raw: string | undefined): string => {
  if (!raw) return 'DATABASE_URL is not set';
  return URL.canParse(raw) ? 'DATABASE_URL is a valid URL' : 'DATABASE_URL is not a valid URL';
};

/** Node (req, res) default export for the Vercel Build Output function bundled by scripts/build-vercel.mjs. */
export default getRequestListener(GET, {
  // A failed cold start (env, database, manifest) must show up in the function logs, not as a bare 500.
  errorHandler: (error) => {
    logApiError(error, {
      source: 'start',
      status: 500,
      note: describeDatabaseUrl(process.env.DATABASE_URL),
    });
    return new Response('Internal Server Error', { status: 500 });
  },
});
