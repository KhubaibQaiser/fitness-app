import { hashKey } from '@tanstack/react-query';
import type { UnitPick } from '../../api';
import type { FailedSave } from '../../api/failed-save';

const place = { name: 'account', href: '/settings' } as const;

const isUnitPick = (variables: unknown): variables is UnitPick =>
  typeof variables === 'object' && variables !== null && 'unit' in variables;

export const unitFailedSave: FailedSave = {
  place,
  words: {
    failed: "The unit wasn't changed.",
    unsure: 'The unit may not be changed.',
    saved: 'Saved',
  },
  isRepeatSafe: true,
  changeOf: (variables: unknown) => {
    if (!isUnitPick(variables)) throw new Error('Account: a unit save without its unit');
    return hashKey(['unit', variables.unit]);
  },
};

export const passwordFailedSave: FailedSave = {
  place,
  words: {
    failed: "The password wasn't changed.",
    unsure: "The password may have changed. If you're signed out, try the new one first.",
    saved: 'Password changed',
  },
  isRepeatSafe: false,
};

export const SIGN_OUT_ALL_UNSURE = 'The other devices may still be signed in.';

export const signOutAllFailedSave: FailedSave = {
  place,
  words: {
    failed: "The other devices weren't signed out.",
    unsure: SIGN_OUT_ALL_UNSURE,
    saved: 'Signed out everywhere',
  },
  isRepeatSafe: false,
};
