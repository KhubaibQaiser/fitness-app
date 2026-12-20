import type { ComponentRef, ReactNode, Ref } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';
import { useGdScreenScroll } from './use-gd-screen-scroll.native';

export type GdScreenScrollFoot = 'dock' | 'bar' | 'none';

type GdScreenScrollProps = Pick<
  ScrollViewProps,
  | 'onScroll'
  | 'onLayout'
  | 'scrollEventThrottle'
  | 'stickyHeaderIndices'
  | 'keyboardShouldPersistTaps'
  | 'contentContainerStyle'
  | 'refreshControl'
> & {
  ref?: Ref<ComponentRef<typeof ScrollView>>;
  children: ReactNode;
  /** Reaches 16 px into the column's gutters and pads back, so card shadows are not cut (shared 9.43). */
  wide?: boolean;
  /** Where the content ends: clear of the phone's dock (the default), of a pinned action bar, or at its last row. */
  foot?: GdScreenScrollFoot;
};

/**
 * Native: the one scrolling column of a Glass Deck screen (shared 9.33). No scroll bar, square at all times, the
 * bottom space and the keyboard (`use-gd-screen-scroll.native.ts`), which a drag takes down (O461); the foot's padding sits on top of the
 * caller's content style, as web's doubled selectors outrank it. It takes no `style`, so a screen cannot round it
 * (O314). Web: `gd-screen-scroll.tsx`.
 */
export const GdScreenScroll = ({
  ref,
  children,
  foot = 'dock',
  wide = false,
  onScroll,
  onLayout,
  scrollEventThrottle,
  stickyHeaderIndices,
  keyboardShouldPersistTaps,
  contentContainerStyle,
  refreshControl,
}: GdScreenScrollProps) => {
  const edges = useGdScreenScroll(foot, wide);
  return (
    <ScrollView
      testID="gd-screen-scroll"
      ref={ref}
      onScroll={onScroll}
      onLayout={onLayout}
      scrollEventThrottle={scrollEventThrottle}
      stickyHeaderIndices={stickyHeaderIndices}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerStyle={[contentContainerStyle, edges.content]}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      automaticallyAdjustKeyboardInsets={edges.adjustKeyboard}
      // O461: a drag down the column takes the keyboard with it, where the scroller owns the keyboard (the dock
      // foot). A bar or none scroller leaves the keyboard to the screen, whose KeyboardAvoidingView follows the
      // keyboard's events, not a drag, so it keeps React Native's default (`none`).
      keyboardDismissMode={edges.adjustKeyboard ? 'interactive' : 'none'}
      style={edges.style}
    >
      {children}
    </ScrollView>
  );
};
