import type { UnitPrefs } from '@gymos/contracts';

export type AccountUnit = keyof UnitPrefs;

/** The roles a coach can hold, in the words Account shows (5.11: "Coach", "Admin", "Owner"). */
const ROLE_WORDS: Record<string, string> = {
  PLATFORM_OPERATOR: 'Platform operator',
  SUPER_ADMIN: 'Owner',
  ORG_ADMIN: 'Admin',
  OUTLET_ADMIN: 'Branch admin',
  COACH_MANAGER: 'Coach manager',
  COACH: 'Coach',
  FRONT_DESK: 'Front desk',
  INSTRUCTOR: 'Instructor',
  CLIENT: 'Client',
  GUARDIAN: 'Guardian',
};

// A role added to the server before this list knows it still reads as words ("NEW_ROLE" → "New role"), not a code.
const asWords = (code: string): string => {
  const words = code.toLowerCase().replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export const accountRoleWords = (roles: readonly string[]): string =>
  roles.map((r) => ROLE_WORDS[r] ?? asWords(r)).join(', ');

const UNIT_WORD: Record<AccountUnit, string> = {
  weight: 'weight',
  height: 'height',
  length: 'measurement',
};

export const accountUnitError = (unit: AccountUnit): string =>
  `Couldn't save the ${UNIT_WORD[unit]} unit. Check your connection, then choose it again.`;

/** The Units heading's status word (5.13): how many saves run, and the word it shows. */
export type AccountSave = { inFlight: number; word: '' | 'Saving…' | 'Saved' };

/** "Saving…" while any save runs; "Saved" once the last one lands; nothing after a failure or the roll-away. */
export const accountSave = (
  s: AccountSave,
  event: 'start' | 'ok' | 'fail' | 'clear',
): AccountSave => {
  switch (event) {
    case 'start':
      return { inFlight: s.inFlight + 1, word: 'Saving…' };
    case 'ok': {
      const inFlight = Math.max(0, s.inFlight - 1);
      return { inFlight, word: inFlight === 0 ? 'Saved' : 'Saving…' };
    }
    case 'fail': {
      const inFlight = Math.max(0, s.inFlight - 1);
      return { inFlight, word: inFlight === 0 ? '' : 'Saving…' };
    }
    case 'clear':
      return s.inFlight === 0 ? { inFlight: 0, word: '' } : s;
    default: {
      const never: never = event;
      throw new Error(`accountSave: unknown event ${String(never)}`);
    }
  }
};

/** The line in the sign-out-everywhere sheet when the server did not confirm: nothing was signed out, so retry. */
export const accountSignOutError = (error: Error | null): string =>
  error === null ? '' : "Couldn't sign out. Check your connection, then try again.";
