import { getRequestListener, RequestError } from '@hono/node-server';
import { ZodError } from 'zod';
import { logApiError } from './log-api-error';
import { problemWithoutContext } from './problems';
import { StartError } from './start-error';
import { GET } from './vercel';

const settingNames = ({ issues }: ZodError): string[] => [
  ...new Set(issues.map(({ path }) => path[0]).filter((name) => typeof name === 'string')),
];

const describeDatabaseUrl = (raw: string | undefined): string => {
  if (!raw) return 'DATABASE_URL is not set';
  return URL.canParse(raw) ? 'DATABASE_URL is a valid URL' : 'DATABASE_URL is not a valid URL';
};

/** Node (req, res) default export for the Vercel Build Output function bundled by scripts/build-vercel.mjs. */
export default getRequestListener(GET, {
  // A failed cold start (env, database, manifest) must show up in the function logs, not as a bare 500.
  errorHandler: (error) => {
    if (error instanceof RequestError) {
      return problemWithoutContext(400, 'BAD_REQUEST', 'The request could not be read');
    }
    const response = new Response('Internal Server Error', { status: 500 });
    if (error instanceof StartError) {
      logApiError(error.cause, {
        source: 'start',
        status: response.status,
        note: describeDatabaseUrl(process.env.DATABASE_URL),
        ...(error.cause instanceof ZodError ? { settings: settingNames(error.cause) } : {}),
      });
    } else {
      logApiError(error, { source: 'outside_app', status: response.status });
    }
    return response;
  },
});
