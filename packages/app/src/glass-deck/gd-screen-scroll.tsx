'use client';

import type { ComponentRef, ReactNode, Ref } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';
import { GD_SCREEN_SCROLL_STYLE_HREF, gdScreenScrollWebCss } from './gd-screen-scroll-web-css';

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
 * Web: the one scrolling column of a Glass Deck screen (shared 9.33). It fills the column the screen places and
 * owns the rest (`gd-screen-scroll-web-css.ts`): no scroll bar, contained overscroll, the bottom space, square
 * corners at all times (a style change on it mid-scroll ends iOS momentum, B11). It takes no `style` and
 * forwards only the props it names, so a screen cannot round it (O314).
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
}: GdScreenScrollProps) => (
  <>
    <style href={GD_SCREEN_SCROLL_STYLE_HREF} precedence="default">
      {gdScreenScrollWebCss()}
    </style>
    <ScrollView
      ref={ref}
      onScroll={onScroll}
      onLayout={onLayout}
      scrollEventThrottle={scrollEventThrottle}
      stickyHeaderIndices={stickyHeaderIndices}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      contentContainerStyle={contentContainerStyle}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      {...({
        dataSet: {
          gdScroll: foot,
          gdWide: wide ? '' : undefined,
        },
      } as object)}
    >
      {children}
    </ScrollView>
  </>
);
