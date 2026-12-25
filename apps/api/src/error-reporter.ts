import { nameAndCode } from '@gymos/db';
import { type ApiErrorFields } from './log-api-error';

export type ReportError = (error: unknown, fields: ApiErrorFields) => void;

export const logReportFailure = (failure: unknown, requestId?: string): void => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'error_report_failed',
      requestId,
      errors: [{ name: nameAndCode(failure).name }],
    }),
  );
};

export const createErrorReporter =
  (targets: readonly ReportError[]): ReportError =>
  (error, fields) => {
    for (const target of targets) {
      try {
        target(error, fields);
      } catch (failure) {
        logReportFailure(failure, fields.requestId);
      }
    }
  };
