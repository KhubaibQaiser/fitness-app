import type { ReactNode } from 'react';
import { GdEmptyNote } from '../../../glass-deck/gd-empty-note/gd-empty-note';
import type { AccountModel } from '../use-account-screen';
import { AccountAboutWell } from './account-about-well/account-about-well.native';
import { AccountDeviceWell } from './account-device-well/account-device-well.native';
import { AccountMealWell } from './account-meal-well/account-meal-well.native';
import { AccountProfileWell } from './account-profile-well/account-profile-well.native';
import { AccountSecurityWell } from './account-security-well/account-security-well.native';
import { AccountUnitsWell } from './account-units-well/account-units-well.native';
import { AccountWho } from './account-who/account-who.native';

/**
 * Native: the pane's blocks in order (Account 5.3), each one grid row that rises on its own (7.1). On a failed
 * first load the note replaces the who block, Profile, Units and Meal planner (state 3).
 */
export const accountBlocks = (m: AccountModel): { key: string; node: ReactNode }[] => {
  const failed = m.failed;
  const all: ({ key: string; node: ReactNode } | null)[] = [
    failed
      ? {
          key: 'note',
          node: (
            <GdEmptyNote
              inFlow
              skyLine
              icon="alert"
              title="Can't load your account"
              line="Check your connection, then try again."
              action={{ label: 'Try again', onPress: m.retry }}
            />
          ),
        }
      : null,
    failed ? null : { key: 'who', node: <AccountWho m={m} /> },
    failed ? null : { key: 'profile', node: <AccountProfileWell m={m} /> },
    failed ? null : { key: 'units', node: <AccountUnitsWell m={m} /> },
    { key: 'device', node: <AccountDeviceWell m={m} /> },
    failed ? null : { key: 'meal', node: <AccountMealWell onOpen={m.openMeals} /> },
    { key: 'security', node: <AccountSecurityWell m={m} /> },
    { key: 'about', node: <AccountAboutWell /> },
  ];
  return all.filter((b) => b !== null);
};
