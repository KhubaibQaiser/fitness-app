import { createElement, useMemo, type ReactNode } from 'react';
import { Animated, type ScrollViewProps } from 'react-native';
// @ts-expect-error React Native publishes no types for its own sticky header; it is typed just below.
import UntypedStickyHeader from 'react-native/Libraries/Components/ScrollView/ScrollViewStickyHeader';

type StickyHeader = NonNullable<ScrollViewProps['StickyHeaderComponent']>;
type Props = Parameters<StickyHeader>[0];
// It takes the props a ScrollView hands any sticky header, and reads the scroll value only through
// `interpolate`, so a sum works too.
const ScrollViewStickyHeader = UntypedStickyHeader as (
  props: Omit<Props, 'scrollAnimatedValue'> & {
    scrollAnimatedValue: Animated.Value | ReturnType<typeof Animated.add>;
  },
) => ReactNode;

/**
 * React Native's own sticky header, fed the scroll position plus how far the native bar reaches into the
 * scroll view. React Native pins a header at the scroll view's top edge and offsets only by an explicit
 * `contentInset`. Under a translucent bar (Today's large title) the view starts behind the bar and the
 * automatic inset never reaches JS, so the header would pin out of sight. Keeping React Native's header
 * keeps its Fabric hit-test sync, so a pinned chip still takes a tap that moves a little.
 *
 * A `.ts` file, not `.tsx`: Metro tries every platform name of `.ts` before any `.tsx` name, so a
 * `.native.tsx` here would lose to the plain `.ts` web stub beside it.
 */
export const pinnedStickyHeader = (barOverlap: Animated.Value): StickyHeader =>
  function PinnedStickyHeader({ scrollAnimatedValue, ...rest }: Props) {
    const shifted = useMemo(
      () => Animated.add(scrollAnimatedValue, barOverlap),
      [scrollAnimatedValue],
    );
    return createElement(ScrollViewStickyHeader, { ...rest, scrollAnimatedValue: shifted });
  };
