import { createErrorReporter } from './error-reporter';
import { logApiError } from './log-api-error';

export const reportError = createErrorReporter([logApiError]);
