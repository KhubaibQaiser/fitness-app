import { useSyncExternalStore } from 'react';
import type { ClientScope } from '@gymos/contracts';
import { MATRIX, type Role } from '@gymos/core/rbac';

/**
 * The "Mine / All coaches" choice (rulings O35), shared by Today and Clients so their counts match.
 * Kept for the session only (Phase 2's call on S02); null until the coach picks, which means the
 * server's default scope.
 */
// Per account, so a later sign-in on the same device starts from its own default.
let choice: { userId: string; scope: ClientScope } | null = null;
const listeners = new Set<() => void>();

export const setScopeChoice = (userId: string, scope: ClientScope) => {
  choice = { userId, scope };
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const snapshot = () => choice;
// The server render always uses the server's default, so hydration matches.
const serverSnapshot = () => null;

export const useScopeChoice = (userId: string | undefined): ClientScope | null => {
  const current = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return current !== null && current.userId === userId ? current.scope : null;
};

const grantsByRole: Partial<Record<string, (typeof MATRIX)[Role]>> = MATRIX;

/**
 * Who sees the switch (Phase 2's call on S02, amending O35): roles that list clients across an org
 * or an outlet, with a coach profile. The server's default scope is `mine` only with a coach
 * profile, so an admin without one sees "All coaches" and no switch ("Mine" would be refused).
 */
export const showsScopeSwitch = (roles: readonly string[], defaultScope: ClientScope): boolean =>
  defaultScope === 'mine' &&
  roles.some((role) => {
    const level = grantsByRole[role]?.['client.list'];
    return level === 'org' || level === 'outlet';
  });
