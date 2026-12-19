import { TabActions } from 'expo-router/react-navigation';
import { COACH_TABS } from '@gymos/app/features/shell/coach-shell';
import type { GdDockHref } from '@gymos/app/glass-deck/gd-dock-items';

type NavState = {
  key: string;
  type?: string;
  routes: readonly { name: string; state?: unknown }[];
};

// The `(coach)` route's own state, wherever Expo Router nests it (its root slot wraps the app's routes).
const coachState = (state: NavState | undefined): NavState | undefined => {
  for (const route of state?.routes ?? []) {
    const child = route.state as NavState | undefined;
    if (route.name === '(coach)') return child;
    const found = coachState(child);
    if (found !== undefined) return found;
  }
  return undefined;
};

/**
 * The action that switches the coach shell to a dock item's tab: React Navigation's `TabActions.jumpTo` (the copy Expo Router runs), targeted at the
 * shell's tab navigator, so the tab's own stack is kept as it was (O419). A route navigation would push the
 * item's root onto that stack instead. Throws when the shell's tabs are not mounted: the dock lives in the shell.
 */
export const coachTabJump = (rootState: NavState | undefined, href: GdDockHref) => {
  const tabs = coachState(rootState);
  if (tabs?.type !== 'tab') throw new Error(`The coach tabs are not mounted (dock item ${href})`);
  const tab = COACH_TABS.find((t) => t.href === href);
  if (tab === undefined) throw new Error(`No coach tab for the dock item ${href}`);
  // `target` addresses the shell's tab navigator, React Navigation's way to dispatch to a navigator by key.
  return { ...TabActions.jumpTo(tab.stack), target: tabs.key };
};
