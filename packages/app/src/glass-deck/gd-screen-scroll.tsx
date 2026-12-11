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
> & {
  ref?: Ref<ComponentRef<typeof ScrollView>>;
  children: ReactNode;
  /** Where the content ends: clear of the phone's dock (the default), of a pinned action bar, or at its last row. */
  foot?: GdScreenScrollFoot;
  /** Reach 16 px into the gutters, pad back by 16 and round the top corners 44 (check-in, shared 9.43). */
  wide?: boolean;
};

/**
 * Web: the one scrolling column of a Glass Deck screen (shared 9.33). It fills the column the screen places and
 * owns the rest (`gd-screen-scroll-web-css.ts`): no scroll bar, contained overscroll, the bottom space and no
 * rounded corners unless `wide`. It takes no `style`, so a screen cannot round it (O314).
 */
export const GdScreenScroll = ({
  ref,
  children,
  foot = 'dock',
  wide = false,
  ...rest
}: GdScreenScrollProps) => (
  <>
    <style href={GD_SCREEN_SCROLL_STYLE_HREF} precedence="default">
      {gdScreenScrollWebCss()}
    </style>
    <ScrollView
      {...rest}
      ref={ref}
      showsVerticalScrollIndicator={false}
      {...({ dataSet: { gdScroll: foot, gdWide: wide ? '' : undefined } } as object)}
    >
      {children}
    </ScrollView>
  </>
);
