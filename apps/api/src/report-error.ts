import { createErrorReporter, logReportFailure } from './error-reporter';
import { logApiError } from './log-api-error';
import { createPostHogTarget } from './posthog-target';

export const createReporting = (projectToken: string | undefined) => {
  const token = projectToken?.trim();
  const posthog = token ? createPostHogTarget(token) : undefined;
  return {
    reportError: createErrorReporter(posthog ? [logApiError, posthog.report] : [logApiError]),
    flushReports: async (): Promise<void> => {
      await posthog?.shutdown().catch((failure: unknown) => logReportFailure(failure));
    },
  };
};

export const { reportError, flushReports } = createReporting(process.env.POSTHOG_PROJECT_TOKEN);
