import { errorChain, withQueryAndSchemaNames } from '@gymos/db';
import { InvalidTenantConfigError } from '@gymos/modules/tenancy';

export type ApiErrorFields = {
  source: 'request' | 'cron' | 'start' | 'outside_app';
  requestId?: string;
  requestIdMadeHere?: boolean;
  method?: string;
  route?: string;
  status?: number;
  job?: string;
  note?: string;
  settings?: string[];
};

const MAX_ERRORS = 10;
const MAX_QUERY_LENGTH = 2000;

export const stackFrames = (error: unknown): string[] | undefined => {
  if (!(error instanceof Error) || error.stack === undefined) return undefined;
  const messageStart = error.stack.indexOf(error.message);
  if (messageStart === -1) return undefined;
  return error.stack
    .slice(messageStart + error.message.length)
    .split('\n')
    .filter((line) => line.startsWith('    at '))
    .map((line) => line.trim());
};

const describeError = (error: unknown) => {
  const described = withQueryAndSchemaNames(error);
  return {
    ...described,
    ...('query' in described ? { query: described.query.slice(0, MAX_QUERY_LENGTH) } : {}),
    ...(error instanceof InvalidTenantConfigError
      ? { orgId: error.orgId, settings: error.settings }
      : {}),
    stack: stackFrames(error),
  };
};

const writeLine = (fields: ApiErrorFields, errors: object[]): void => {
  console.error(JSON.stringify({ level: 'error', event: 'api_error', ...fields, errors }));
};

export const logApiError = (error: unknown, fields: ApiErrorFields): void => {
  try {
    writeLine(fields, errorChain(error).slice(0, MAX_ERRORS).map(describeError));
  } catch {
    writeLine(fields, [{ name: 'unreadable' }]);
  }
};
