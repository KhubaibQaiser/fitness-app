import { waitUntil } from '@vercel/functions';
import { PostHog } from 'posthog-node';
import { cleanException } from '@gymos/core';
import { errorChain, nameAndCode, withQueryAndSchemaNames } from '@gymos/db';
import { logReportFailure, type ReportError } from './error-reporter';
import { stackFrames, type ApiErrorFields } from './log-api-error';

const EU_HOST = 'https://eu.i.posthog.com';
const REQUEST_TIMEOUT_MS = 3000;
const MAX_RETRIES = 1;
const MAX_ERRORS = 10;
const BURST = 10;
const REFILL_MS = 10_000;
const SHUTDOWN_TIMEOUT_MS = 7000;

const SENT_PROPERTIES = [
  'source',
  'route',
  'method',
  'status',
  'request_id',
  'job',
  'error_code',
  'table_name',
  'constraint_name',
  'routine',
  '$exception_level',
  '$lib',
  '$lib_version',
  '$is_server',
  '$geoip_disable',
];

const withoutMessages = (error: unknown): Error | undefined =>
  errorChain(error)
    .slice(0, MAX_ERRORS)
    .reduceRight<Error | undefined>((cause, link) => {
      const { name } = nameAndCode(link);
      const copy = new Error(name, cause === undefined ? {} : { cause });
      copy.name = name;
      copy.stack = ['Error', ...(stackFrames(link) ?? []).map((line) => `    ${line}`)].join('\n');
      return copy;
    }, undefined);

const reportProperties = (error: unknown, fields: ApiErrorFields) => {
  const described = errorChain(error).map(withQueryAndSchemaNames);
  const { source, route, method, status, requestId, requestIdMadeHere, job } = fields;
  return {
    source,
    route,
    method,
    status,
    request_id: requestIdMadeHere === true ? requestId : undefined,
    job,
    error_code: described.find(({ code }) => code !== undefined)?.code,
    ...Object.fromEntries(
      described.flatMap((link) =>
        Object.entries(link).filter(([key]) => SENT_PROPERTIES.includes(key)),
      ),
    ),
  };
};

const createBurstLimit = () => {
  const buckets = new Map<string, { tokens: number; since: number }>();
  return (kind: string): boolean => {
    const now = Date.now();
    const bucket = buckets.get(kind) ?? { tokens: BURST, since: now };
    const refills = Math.floor((now - bucket.since) / REFILL_MS);
    const tokens = Math.min(BURST, bucket.tokens + refills);
    const since = tokens === BURST ? now : bucket.since + refills * REFILL_MS;
    buckets.set(kind, { tokens: Math.max(tokens - 1, 0), since });
    return tokens > 0;
  };
};

export const createPostHogTarget = (projectToken: string) => {
  const client = new PostHog(projectToken, {
    host: EU_HOST,
    requestTimeout: REQUEST_TIMEOUT_MS,
    captureMaxRetries: MAX_RETRIES,
    disableGeoip: true,
    beforeSend: (event) =>
      event.event === '$exception'
        ? { ...event, properties: cleanException(event.properties ?? {}, SENT_PROPERTIES) }
        : null,
  });
  client.on('error', (failure: unknown) => logReportFailure(failure));
  const allows = createBurstLimit();
  const report: ReportError = (error, fields) => {
    const properties = reportProperties(error, fields);
    if (!allows(`${nameAndCode(error).name} ${properties.error_code}`)) return;
    waitUntil(
      client
        .captureExceptionImmediate(withoutMessages(error), { properties })
        .catch((failure: unknown) => logReportFailure(failure, fields.requestId)),
    );
  };
  return {
    report,
    shutdown: () => client.shutdown(SHUTDOWN_TIMEOUT_MS),
  };
};
