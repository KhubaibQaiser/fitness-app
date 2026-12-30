import { ApiError } from '@gymos/contracts';

const REASON_MIN = 5;
export const REASON_SHORT = 'Give a reason of at least 5 characters, so the audit log is useful.';

const GATE_REASONS = [
  ['UNDER_16', 'under 16'],
  ['MEDICAL_RESTRICTION', 'with a medical restriction'],
  ['PREGNANCY', 'who is pregnant'],
] as const;

export const isReasonShort = (reason: string): boolean => reason.trim().length < REASON_MIN;

export const needsReason = (error: unknown): error is ApiError =>
  error instanceof ApiError && error.code === 'BLOCKED_REQUIRES_OVERRIDE';

export const reasonLine = (what: string, detail = ''): string => {
  const codes = detail.split(', ');
  const why = GATE_REASONS.filter(([code]) => codes.includes(code)).map(([, words]) => words);
  const who = why.length === 0 ? 'this client' : `a client ${why.join(' ')}`;
  return `${what} by itself for ${who}. Your reason is kept in the audit log.`;
};
