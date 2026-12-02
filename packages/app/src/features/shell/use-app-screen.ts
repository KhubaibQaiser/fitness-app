'use client';

import { isWeb, useSafeAreaInsets } from '@gymos/platform';
import { isRtl } from '@gymos/ui';
import { clientIdOf, matchRoute } from './route-map';
import { useAppChrome } from './use-app-chrome';

/** What AppScreen draws from: its own route's tab bar state and the insets (F6 B3, N7, N3). */
export const useAppScreen = (hasFooter: boolean, avoidKeyboard: boolean | undefined) => {
  const { allowMobileTabBar, pathname } = useAppChrome();
  const insets = useSafeAreaInsets();
  const rtl = isRtl();
  return {
    allowMobileTabBar,
    bottomInset: insets.bottom,
    // Native: the tab's own provider counts the iPad's open sidebar as a side inset, and a vertical
    // scroll view's automatic adjustment never pads sideways (F6 fix round 4). Insets are physical.
    // Sheets and modals read the same provider though the sidebar never covers them, so only they skip
    // the insets. Pushed screens keep them, the plan editor included: the sidebar can stay beside it.
    sideInsets:
      isWeb || (!allowMobileTabBar && !matchRoute(pathname)?.pushes)
        ? undefined
        : {
            paddingStart: rtl ? insets.right : insets.left,
            paddingEnd: rtl ? insets.left : insets.right,
          },
    avoid: avoidKeyboard ?? hasFooter,
    // Only the web bar sits in the page; native tab bars inset the screen themselves.
    chrome: isWeb && allowMobileTabBar ? ('mobile' as const) : ('bare' as const),
    // A task screen about one client opens with the client line (requirement 2).
    taskClientId: allowMobileTabBar ? null : clientIdOf(pathname),
  };
};
