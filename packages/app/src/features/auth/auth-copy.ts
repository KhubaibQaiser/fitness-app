/** The five contents of the one panel, in the order that sets which way an exchange slides (auth design.md 7.6). */
export type AuthView = 'signin' | 'forgot' | 'reset' | 'signup' | 'code';
export const AUTH_ORDER: readonly AuthView[] = ['signin', 'forgot', 'reset', 'signup', 'code'];

/** A later content arrives from the right (1); an earlier one from the left (-1). */
export const authDirection = (from: AuthView, to: AuthView): 1 | -1 =>
  AUTH_ORDER.indexOf(to) > AUTH_ORDER.indexOf(from) ? 1 : -1;

/** The three routes; a code step shares its form's route. */
export type AuthBase = 'signin' | 'signup' | 'forgot';
export const AUTH_PATH: Record<AuthBase, '/login' | '/signup' | '/forgot-password'> = {
  signin: '/login',
  signup: '/signup',
  forgot: '/forgot-password',
};
export const authBase = (view: AuthView): AuthBase =>
  view === 'code' ? 'signup' : view === 'reset' ? 'forgot' : view;
export const authBaseOfPath = (path: string | null | undefined): AuthBase =>
  path === AUTH_PATH.signup ? 'signup' : path === AUTH_PATH.forgot ? 'forgot' : 'signin';

/** The sentence on the sky, which is the screen's heading (5.1). */
export const AUTH_SENTENCE: Record<AuthView, string> = {
  signin: 'Sign in to your coaching workstation.',
  signup: 'Create your coaching workspace.',
  code: 'Create your coaching workspace.',
  forgot: 'Reset your password.',
  reset: 'Reset your password.',
};
export const AUTH_RESET_DONE = 'Password updated. Signing you in.';
export const AUTH_CHECK_NEEDED = "Confirm you're a person to go on.";
export const AUTH_EMAIL_FORGOTTEN = 'Email forgotten.';
export const AUTH_NEW_CODE = 'A new code is on its way.';

/** Sign in, after a sign-out whose server call failed: this device is out, the server's session may not be. */
export const AUTH_SIGNED_OUT_UNCONFIRMED =
  "You're signed out on this device. We couldn't confirm it with the server, so the session may stay active until it expires.";

/** A failed refresh on web (ADR-0030). A deliberate Sign out does not use this sentence. */
export const AUTH_SESSION_ENDED = 'Your session ended. Sign in again.';
export const AUTH_RETRY = 'Try again';

/** The primary's words (5.7). */
export const AUTH_BUTTON: Record<AuthView, { idle: string; waiting: string }> = {
  signin: { idle: 'Sign in', waiting: 'Signing in…' },
  signup: { idle: 'Continue', waiting: 'Sending code…' },
  code: { idle: 'Verify and create account', waiting: 'Creating account…' },
  forgot: { idle: 'Send code', waiting: 'Sending…' },
  reset: { idle: 'Update password', waiting: 'Updating…' },
};

/** What the live region says when a form that signs the coach in succeeds (section 9). */
export const AUTH_SUCCESS: Partial<Record<AuthView, string>> = {
  signin: 'Signed in.',
  code: 'Account created.',
  reset: AUTH_RESET_DONE,
};

export type AuthField = 'name' | 'email' | 'phone' | 'password' | 'joinCode' | 'code';
export type AuthValues = Record<AuthField, string>;
export type AuthErrors = Partial<Record<AuthField, string>>;

export const AUTH_FIELDS: Record<AuthView, readonly AuthField[]> = {
  signin: ['email', 'password'],
  signup: ['name', 'email', 'phone', 'password', 'joinCode'],
  code: ['code'],
  forgot: ['email'],
  reset: ['code', 'password'],
};

export type AuthFieldSpec = {
  label: string;
  required: boolean;
  autoComplete: string;
  placeholder?: string;
  helper?: string;
  password?: true;
  /** Keyboard hints (5.3): the type of keyboard and how the first letters are cased. */
  inputMode?: 'email' | 'tel';
  autoCapitalize: 'none' | 'words' | 'characters';
};

const EMAIL = {
  label: 'Email',
  required: true,
  placeholder: 'coach@example.com',
  inputMode: 'email',
  autoCapitalize: 'none',
} as const;
const NEW_PASSWORD = {
  required: true,
  autoComplete: 'new-password',
  placeholder: 'At least 8 characters',
  password: true,
  autoCapitalize: 'none',
} as const;
const CODE: AuthFieldSpec = {
  label: 'Verification code',
  required: true,
  autoComplete: 'one-time-code',
  autoCapitalize: 'none',
};

const SPECS: Record<AuthView, Partial<Record<AuthField, AuthFieldSpec>>> = {
  signin: {
    email: { ...EMAIL, autoComplete: 'username' },
    password: {
      label: 'Password',
      required: true,
      autoComplete: 'current-password',
      placeholder: 'Your password',
      password: true,
      autoCapitalize: 'none',
    },
  },
  signup: {
    name: {
      label: 'Full name',
      required: true,
      autoComplete: 'name',
      placeholder: 'Your name',
      autoCapitalize: 'words',
    },
    email: { ...EMAIL, autoComplete: 'email' },
    phone: {
      label: 'Phone',
      required: true,
      autoComplete: 'tel',
      // Synthetic on purpose: the old example looked like a real number (5.3).
      placeholder: '+923000000000 or 03000000000',
      helper: 'Used to prevent duplicate accounts',
      inputMode: 'tel',
      autoCapitalize: 'none',
    },
    password: { ...NEW_PASSWORD, label: 'Password' },
    joinCode: {
      label: 'Gym join code',
      required: false,
      autoComplete: 'off',
      helper: 'Leave blank to create your own coaching workspace',
      autoCapitalize: 'characters',
    },
  },
  code: { code: CODE },
  forgot: {
    email: {
      ...EMAIL,
      autoComplete: 'username',
      helper: 'We will email a verification code if the account exists',
    },
  },
  reset: { code: CODE, password: { ...NEW_PASSWORD, label: 'New password' } },
};

export const authFieldSpec = (view: AuthView, field: AuthField): AuthFieldSpec => {
  const spec = SPECS[view][field];
  if (spec === undefined) throw new Error(`authFieldSpec: ${view} has no ${field} field`);
  return spec;
};

type Rule = (value: string) => string | undefined;
const under =
  (n: number, message: string): Rule =>
  (value) =>
    value.trim().length < n ? message : undefined;
const NEW_PASSWORD_RULE: Rule = (v) => (v.length < 8 ? 'Use at least 8 characters.' : undefined);
const SIX: Rule = (v) => (v.length !== 6 ? 'Enter all 6 digits of the code.' : undefined);

/** The app's own thresholds (5.3). The join code is not checked on the client. */
const RULES: Record<AuthView, Partial<Record<AuthField, Rule>>> = {
  signin: {
    email: under(3, 'Enter your email address.'),
    password: (v) =>
      v.length === 0
        ? 'Enter your password.'
        : v.length < 8
          ? 'Passwords have at least 8 characters.'
          : undefined,
  },
  signup: {
    name: under(1, 'Enter your full name.'),
    email: under(4, 'Enter your email address.'),
    phone: under(7, 'Enter your phone number, with its country or area code.'),
    password: NEW_PASSWORD_RULE,
  },
  code: { code: SIX },
  forgot: { email: under(4, 'Enter your email address.') },
  reset: { code: SIX, password: NEW_PASSWORD_RULE },
};

/** Every failing field's sentence, in the form's field order. Submit is never blocked: this says what is missing. */
export const authValidate = (view: AuthView, values: AuthValues): AuthErrors => {
  const errors: AuthErrors = {};
  for (const field of AUTH_FIELDS[view]) {
    const message = RULES[view][field]?.(values[field]);
    if (message !== undefined) errors[field] = message;
  }
  return errors;
};

/** What the alert region says for field errors: "N problems. " first when more than one (section 9). */
export const authProblems = (view: AuthView, errors: AuthErrors): string => {
  const lines = AUTH_FIELDS[view].flatMap((field) => errors[field] ?? []);
  return (lines.length > 1 ? `${lines.length} problems. ` : '') + lines.join(' ');
};

export type AuthFooterLink = {
  label: string;
  side: 'start' | 'end';
  /** The strong link is the way to the other form; the rest are quiet (5.6). */
  strong?: true;
  icon?: 'rightArrow' | 'leftArrow';
  to: AuthView | 'resend' | 'details';
};
const TO_SIGN_IN: AuthFooterLink = {
  label: 'Sign in',
  side: 'end',
  strong: true,
  icon: 'rightArrow',
  to: 'signin',
};
const RESEND: AuthFooterLink = { label: 'Resend code', side: 'start', to: 'resend' };

/** The footer row per content (5.6). */
export const AUTH_FOOTER: Record<AuthView, { text?: string; links: readonly AuthFooterLink[] }> = {
  signin: {
    text: 'New to GymOS?',
    links: [
      {
        label: 'Create coach account',
        side: 'end',
        strong: true,
        icon: 'rightArrow',
        to: 'signup',
      },
    ],
  },
  signup: { text: 'Already have an account?', links: [TO_SIGN_IN] },
  code: { links: [RESEND, { label: 'Edit details', side: 'start', to: 'details' }, TO_SIGN_IN] },
  forgot: { links: [{ label: 'Back to sign in', side: 'start', icon: 'leftArrow', to: 'signin' }] },
  reset: {
    links: [RESEND, { label: 'Back to sign in', side: 'end', icon: 'leftArrow', to: 'signin' }],
  },
};
export const AUTH_RESENDING = 'Resending…';
