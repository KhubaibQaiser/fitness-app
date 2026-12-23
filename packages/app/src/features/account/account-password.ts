import { ApiError, type ChangePasswordInput } from '@gymos/contracts';
import type { GdGoPhase } from '@gymos/ui';
import { AUTH_TROUBLE, type AuthNotice } from '../auth/auth-outcomes';

export type PasswordField = keyof ChangePasswordInput;

export const PASSWORD_FIELDS: readonly PasswordField[] = ['currentPassword', 'newPassword'];

export const PASSWORD_COPY = {
  title: 'Change password',
  hint: 'Other devices will be signed out. This one stays signed in.',
  submit: 'Change password',
  retry: 'Try again',
  waiting: 'Changing…',
  rowIdle: 'Other devices are signed out when it changes.',
  rowChanged: 'Changed just now. Other devices were signed out.',
  sayWaiting: 'Changing your password.',
  sayChanged: 'Password changed. Other devices were signed out.',
  helper: 'At least 8 characters',
  currentEmpty: 'Enter your current password.',
  currentWrong: "That isn't your current password.",
  newShort: 'Use at least 8 characters.',
  newLong: 'Use 200 characters or fewer.',
  newSame: 'The new password is the same as the current one. Choose a different one.',
  tooMany: 'Too many attempts. Try again in a few minutes.',
  offline: "Can't reach GymOS. Check your connection.",
  unconfirmed:
    "We couldn't confirm the change. It may have been saved, so if you're signed out, try your new password first.",
  noPassword: 'This account has no password to change.',
} as const;

export type PasswordErrors = Partial<Record<PasswordField, string>>;

export type PasswordOutcome =
  | { kind: 'fields'; errors: PasswordErrors; wrongCurrent: boolean }
  | { kind: 'notice'; notice: AuthNotice; retry: boolean };

const MIN = 8;
const MAX = 200;

const newPasswordError = ({ currentPassword, newPassword }: ChangePasswordInput) => {
  if (newPassword.length < MIN) return PASSWORD_COPY.newShort;
  if (newPassword.length > MAX) return PASSWORD_COPY.newLong;
  return newPassword === currentPassword ? PASSWORD_COPY.newSame : undefined;
};

export const passwordProblems = (values: ChangePasswordInput): PasswordErrors => {
  const next = newPasswordError(values);
  return {
    ...(values.currentPassword === '' ? { currentPassword: PASSWORD_COPY.currentEmpty } : {}),
    ...(next === undefined ? {} : { newPassword: next }),
  };
};

const notice = (
  icon: AuthNotice['icon'],
  text: string,
  { retry = false, requestId }: { retry?: boolean; requestId?: string | undefined } = {},
): PasswordOutcome => ({
  kind: 'notice',
  notice: { icon, text, ...(requestId ? { reference: `Reference: ${requestId}` } : {}) },
  retry,
});

export const PASSWORD_OFFLINE = notice('off', PASSWORD_COPY.offline, { retry: true });

export const passwordFailure = (error: unknown): PasswordOutcome => {
  if (!(error instanceof ApiError)) return notice('off', PASSWORD_COPY.unconfirmed);
  if (error.status >= 500 || error.status === 401)
    return notice('warn', PASSWORD_COPY.unconfirmed, { requestId: error.requestId });
  if (error.code === 'WRONG_CURRENT_PASSWORD')
    return {
      kind: 'fields',
      errors: { currentPassword: PASSWORD_COPY.currentWrong },
      wrongCurrent: true,
    };
  if (error.status === 429) return notice('clock', PASSWORD_COPY.tooMany);
  if (error.code === 'NO_PASSWORD') return notice('warn', PASSWORD_COPY.noPassword);
  return notice('warn', AUTH_TROUBLE, { requestId: error.requestId });
};

export type PasswordState = {
  values: ChangePasswordInput;
  errors: PasswordErrors;
  notice: AuthNotice | null;
  phase: GdGoPhase;
  retry: boolean;
  answers: number;
  shakes: number;
  say: string;
};

export const passwordStart: PasswordState = {
  values: { currentPassword: '', newPassword: '' },
  errors: {},
  notice: null,
  phase: 'idle',
  retry: false,
  answers: 0,
  shakes: 0,
  say: '',
};

export type PasswordAction =
  | { type: 'reset' }
  | { type: 'forget' }
  | { type: 'edit'; field: PasswordField; value: string }
  | { type: 'send' }
  | { type: 'changed' }
  | { type: 'failed'; outcome: PasswordOutcome };

const problemsSaid = (errors: PasswordErrors): string => {
  const lines = PASSWORD_FIELDS.flatMap((field) => errors[field] ?? []);
  return [...(lines.length > 1 ? [`${lines.length} problems.`] : []), ...lines].join(' ');
};

export const passwordReducer = (s: PasswordState, action: PasswordAction): PasswordState => {
  switch (action.type) {
    case 'reset':
      return passwordStart;
    case 'forget':
      return { ...s, values: passwordStart.values };
    case 'edit':
      return {
        ...s,
        values: { ...s.values, [action.field]: action.value },
        errors: { ...s.errors, [action.field]: undefined },
        retry: false,
      };
    case 'send':
      return {
        ...s,
        errors: {},
        notice: null,
        phase: 'waiting',
        retry: false,
        say: PASSWORD_COPY.sayWaiting,
      };
    case 'changed':
      return { ...s, phase: 'success', say: PASSWORD_COPY.sayChanged };
    case 'failed': {
      const { outcome } = action;
      const next = { ...s, phase: 'idle' as const, answers: s.answers + 1 };
      return outcome.kind === 'notice'
        ? { ...next, errors: {}, notice: outcome.notice, retry: outcome.retry, say: '' }
        : {
            ...next,
            errors: outcome.errors,
            notice: null,
            retry: false,
            shakes: s.shakes + (outcome.wrongCurrent ? 1 : 0),
            say: problemsSaid(outcome.errors),
          };
    }
    default: {
      const never: never = action;
      throw new Error(`passwordReducer: unknown action ${JSON.stringify(never)}`);
    }
  }
};
