'use client';

import { isWeb, useSafeAreaInsets } from '@gymos/platform';
import { clientIdOf } from './route-map';
import { useAppChrome } from './use-app-chrome';

/** What AppScreen draws from: its own route's tab bar state and the bottom inset (F6 B3, N7, N3). */
export const useAppScreen = (hasFooter: boolean, avoidKeyboard: boolean | undefined) => {
  const { allowMobileTabBar, pathname } = useAppChrome();
  return {
    allowMobileTabBar,
    bottomInset: useSafeAreaInsets().bottom,
    avoid: avoidKeyboard ?? hasFooter,
    // Only the web bar sits in the page; native tab bars inset the screen themselves.
    chrome: isWeb && allowMobileTabBar ? ('mobile' as const) : ('bare' as const),
    // A task screen about one client opens with the client line (requirement 2).
    taskClientId: allowMobileTabBar ? null : clientIdOf(pathname),
  };
};
