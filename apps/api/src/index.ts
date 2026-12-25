import { serve } from '@hono/node-server';
import { createDb, errorForLog } from '@gymos/db';
import { readManifestFile, syncSingleOrgRegistryFromFile } from '@gymos/modules/tenancy';
import { buildApp } from './app';
import { loadEnv } from './env';
import { flushReports, reportError } from './report-error';

const start = async (): Promise<void> => {
  const env = loadEnv(process.env);
  const { db } = createDb(env.DATABASE_URL);

  /** Bootstrap file for public config / OpenAPI; registry is source of truth per org. */
  const manifest = readManifestFile(env.TENANT_MANIFEST_PATH);
  await syncSingleOrgRegistryFromFile(db, env.TENANT_MANIFEST_PATH);

  const app = buildApp({ db, manifest, env, reportError });

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`gymos api listening on :${info.port} (ai mode: ${env.AI_MODE})`);
  });
};

await start().catch(async (error: unknown) => {
  console.error('API failed to start', errorForLog(error));
  reportError(error, { source: 'start' });
  await flushReports();
  process.exit(1);
});
