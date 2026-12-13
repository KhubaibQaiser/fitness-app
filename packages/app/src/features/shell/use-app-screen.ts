'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PixelRatio,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { isWeb, useSafeAreaInsets } from '@gymos/platform';
import { isRtl, useTheme, type TamaguiElement } from '@gymos/ui';
import { pinnedStickyHeader } from './pinned-sticky-header';
import { matchRoute } from './route-map';
import { useAppChrome } from './use-app-chrome';
import { useRouteClientId } from './use-route-client-id';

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

// A flat clause per property, as the kit writes its responsive values: a `$tablet` object zeroed only the sides.
const phoneOnly = (px: number) => `${px}px tablet:0px desktop:0px` as const;

/**
 * The pinned row's own padding (the S02 mock's `.stuck`). Web pins it below 744 px only, so from there the
 * slot adds none and a screen's phone-only chips leave no gap. Native pins at every width and keeps it.
 */
export const pinnedSlotPadding = (web: boolean) =>
  // In px from the mock (`.stuck { padding: 4px 16px 12px }`): the numeric space tokens aren't a 4 px scale.
  web
    ? ({
        paddingTop: phoneOnly(4),
        paddingBottom: phoneOnly(12),
        paddingHorizontal: phoneOnly(16),
      } as const)
    : ({ paddingTop: 4, paddingBottom: 12, paddingHorizontal: '16px md:8' } as const);

/**
 * The `beforePinned` slot's padding. Web phones: the mock's page padding (`.pg-phone`: 12 px under the bar,
 * 16 px gutters). Web from 744 px: none, so a screen whose content there is hidden leaves no gap and sets its
 * own. Native keeps the Screen's top padding under the large title, with the same 16 pt phone gutters.
 */
export const beforePinnedPadding = (web: boolean) =>
  web
    ? ({ paddingTop: phoneOnly(12), paddingHorizontal: phoneOnly(16) } as const)
    : ({ paddingTop: '5', paddingHorizontal: '16px md:8' } as const);

/**
 * What AppScreen draws from: its own route's tab bar state and the insets (F6 B3, N7, N3). `tracksStuck`:
 * the screen passes content above its pinned header, so the header is in the flow at rest and takes its
 * glass only once it reaches the bar (the S02 mock's `.stuck`). Without it the header is stuck from the start.
 */
export const useAppScreen = (
  hasFooter: boolean,
  avoidKeyboard: boolean | undefined,
  tracksStuck = false,
) => {
  const { allowMobileTabBar, pathname } = useAppChrome();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const barBottom = collapsedBarBottom(insets.top, width > height);
  // Native: how far the collapsed bar reaches into the scroll view, the line a pinned header sticks to.
  // Until the scroll view is measured it counts from the window's top, where a large title puts it.
  const [barOverlap] = useState(() => new Animated.Value(barBottom));
  const [StickyHeader] = useState(() => (isWeb ? undefined : pinnedStickyHeader(barOverlap)));
  const [reached, setReached] = useState(false);
  // Web: a 1 px line the bar's height above the header (shell-styles.ts), so it leaves the viewport's top
  // as the header meets the bar. An observer, not a scroll listener: it fires once per change (motion.md §5.2).
  const stuckSentinel = useRef<TamaguiElement>(null);
  // A task screen about one client opens with the client line (requirement 2).
  const taskClientId = useRouteClientId(!allowMobileTabBar);
  useEffect(() => {
    const line = stuckSentinel.current;
    // No line: native, or a web header that doesn't pin (after a client line), which draws no glass.
    if (!isWeb || !(line instanceof Element)) return;
    const observer = new IntersectionObserver((entries) => {
      // Entries come oldest first, so the last one is where the line is now.
      const entry = entries[entries.length - 1];
      // Gone past the top, not waiting below the fold.
      if (entry !== undefined)
        setReached(
          !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0),
        );
    });
    observer.observe(line);
    return () => observer.disconnect();
    // The line mounts and unmounts with the client line too, so the observer follows both.
  }, [tracksStuck, taskClientId]);
  // Native: React Native's sticky header tells its child nothing, so the same sum it pins by is kept here:
  // the scroll offset plus the bar's overlap against the header's Y in the content. No offset yet is at rest.
  const pin = useRef({ offsetY: null as number | null, overlap: barBottom, rowY: Infinity });
  const syncReached = () => {
    const { offsetY, overlap, rowY } = pin.current;
    // On the JS thread, so the glass can land a frame or two after the pin. Set plainly: an async measure
    // would compare against a stale render's value, and React skips an equal one itself.
    setReached(offsetY !== null && offsetY + overlap >= rowY);
  };
  const rtl = isRtl();
  const refreshTint: unknown = useTheme().actionText?.val;
  // Every theme defines actionText, so a miss is a broken theme, not a state to draw around.
  if (typeof refreshTint !== 'string') throw new Error('AppScreen: the theme has no actionText');
  return {
    StickyHeader,
    stuck: !tracksStuck || reached,
    stuckSentinel,
    // Native: the header is the scroll child right after `beforePinned`, so it starts where that ends.
    measurePinnedY: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      pin.current.rowY = layout.y + layout.height;
      syncReached();
    },
    trackPinned: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      pin.current.offsetY = nativeEvent.contentOffset.y;
      syncReached();
    },
    // A translucent bar (a large title) covers the scroll view's top; an opaque one ends above it (0).
    measureBarOverlap: ({ currentTarget }: LayoutChangeEvent) => {
      // The new architecture hands over the view; a bare tag would mean the old one, which the app doesn't run.
      if (typeof currentTarget === 'number')
        throw new Error('AppScreen: got a view tag, not a view');
      currentTarget.measureInWindow((_x, y) => {
        pin.current.overlap = Math.max(0, barBottom - y);
        barOverlap.setValue(pin.current.overlap);
        syncReached();
      });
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
    taskClientId,
  };
};
