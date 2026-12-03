'use client';

import { useState } from 'react';
import {
  Animated,
  Dimensions,
  PixelRatio,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import { isWeb, useSafeAreaInsets } from '@gymos/platform';
import { isRtl, useTheme } from '@gymos/ui';
import { pinnedStickyHeader } from './pinned-sticky-header';
import { clientIdOf, matchRoute } from './route-map';
import { useAppChrome } from './use-app-chrome';

/**
 * Where the collapsed native bar ends, in window points, sized as the navigator sizes it
 * (getDefaultHeaderHeight): 44 pt on an iPhone, 32 in landscape, 50 on an iPad (no iPhone is 744 pt on its
 * short side), below the status bar, which on a Dynamic Island iPhone ends about 5 pt above the safe area.
 */
export const collapsedBarBottom = (safeTop: number, landscape: boolean) => {
  const screen = Dimensions.get('screen');
  const bar = Math.min(screen.width, screen.height) >= 744 ? 50 : landscape ? 32 : 44;
  return (safeTop > 50 ? safeTop - (5 + 1 / PixelRatio.get()) : safeTop) + bar;
};

/**
 * The pinned row's place among the scroll children on native: after a task screen's client line and after
 * `beforePinned`, each one child when present. Web needs none: CSS lets the row scroll until it meets the bar.
 */
export const pinnedStickyIndex = (hasClientLine: boolean, hasBeforePinned: boolean) =>
  (hasClientLine ? 1 : 0) + (hasBeforePinned ? 1 : 0);

const NO_PADDING = { paddingTop: 0, paddingBottom: 0, paddingHorizontal: 0 } as const;

/**
 * The pinned row's own padding (the S02 mock's `.stuck`). Web pins it below 744 px only, so from there the
 * slot adds none and a screen's phone-only chips leave no gap. Native pins at every width and keeps it.
 */
export const pinnedSlotPadding = (web: boolean) =>
  ({
    paddingTop: '1',
    paddingBottom: '3',
    ...(web
      ? { paddingHorizontal: '4', $tablet: NO_PADDING, $desktop: NO_PADDING }
      : { paddingHorizontal: '4 md:8' }),
  }) as const;

/** What AppScreen draws from: its own route's tab bar state and the insets (F6 B3, N7, N3). */
export const useAppScreen = (hasFooter: boolean, avoidKeyboard: boolean | undefined) => {
  const { allowMobileTabBar, pathname } = useAppChrome();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const barBottom = collapsedBarBottom(insets.top, width > height);
  // Native: how far the collapsed bar reaches into the scroll view, the line a pinned header sticks to.
  // Until the scroll view is measured it counts from the window's top, where a large title puts it.
  const [barOverlap] = useState(() => new Animated.Value(barBottom));
  const [StickyHeader] = useState(() => (isWeb ? undefined : pinnedStickyHeader(barOverlap)));
  const rtl = isRtl();
  const refreshTint: unknown = useTheme().actionText?.val;
  // Every theme defines actionText, so a miss is a broken theme, not a state to draw around.
  if (typeof refreshTint !== 'string') throw new Error('AppScreen: the theme has no actionText');
  return {
    StickyHeader,
    // A translucent bar (a large title) covers the scroll view's top; an opaque one ends above it (0).
    measureBarOverlap: ({ currentTarget }: LayoutChangeEvent) => {
      // The new architecture hands over the view; a bare tag would mean the old one, which the app doesn't run.
      if (typeof currentTarget === 'number')
        throw new Error('AppScreen: got a view tag, not a view');
      currentTarget.measureInWindow((_x, y) => barOverlap.setValue(Math.max(0, barBottom - y)));
    },
    // The pull-to-refresh spinner draws in the brand's text tone, as the kit's loading spinner does.
    refreshTint,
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
