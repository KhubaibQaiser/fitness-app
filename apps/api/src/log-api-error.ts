import { errorChain, withQueryAndSchemaNames } from '@gymos/db';

export type ApiErrorFields = {
  source: 'request' | 'cron' | 'start';
  requestId?: string;
  method?: string;
  route?: string;
  status?: number;
  job?: string;
  note?: string;
};

const stackFrames = (error: unknown): string[] | undefined => {
  if (!(error instanceof Error) || error.stack === undefined) return undefined;
  const messageStart = error.stack.indexOf(error.message);
  if (messageStart === -1) return undefined;
  return error.stack
    .slice(messageStart + error.message.length)
    .split('\n')
    .filter((line) => line.startsWith('    at '))
    .map((line) => line.trim());
};

export const logApiError = (error: unknown, fields: ApiErrorFields): void => {
  const errors = errorChain(error).map((inChain) => ({
    ...withQueryAndSchemaNames(inChain),
    stack: stackFrames(inChain),
  }));
  console.error(JSON.stringify({ level: 'error', event: 'api_error', ...fields, errors }));
};
