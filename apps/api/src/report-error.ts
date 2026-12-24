import { createErrorReporter, type ReportError } from './error-reporter';
import { logApiError } from './log-api-error';
import { createPostHogTarget } from './posthog-target';

export const createReportError = (projectToken: string | undefined): ReportError => {
  const token = projectToken?.trim();
  return createErrorReporter(token ? [logApiError, createPostHogTarget(token)] : [logApiError]);
};

export const reportError = createReportError(process.env.POSTHOG_PROJECT_TOKEN);
