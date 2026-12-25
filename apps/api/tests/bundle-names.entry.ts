import { DrizzleQueryError } from 'drizzle-orm';
import { logApiError } from '../src/log-api-error';

export const logFailedQuery = (): void => {
  logApiError(new DrizzleQueryError('select 1', []), { source: 'request' });
};
