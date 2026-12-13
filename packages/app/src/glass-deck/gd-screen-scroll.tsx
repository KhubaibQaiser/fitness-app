'use client';

import type { ComponentRef, ReactNode, Ref } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';
import {
  GD_SCREEN_SCROLL_STYLE_HREF,
  gdScreenScrollWebCss,
  type GdScreenScrollPinRadius,
} from './gd-screen-scroll-web-css';
import { useGdDocumentScroll } from './use-gd-document-scroll';

export type GdScreenScrollFoot = 'dock' | 'bar' | 'none';

/** A widened scroller cannot pin: its corner would not sit on the plate's corner (shared 9.33). */
type GdScreenScrollShape =
  | { wide: true; pinned?: never; pinRadius?: never }
  | { wide?: false; pinned: boolean; pinRadius: GdScreenScrollPinRadius }
  | { wide?: false; pinned?: never; pinRadius?: never };

type GdScreenScrollProps = Pick<
  ScrollViewProps,
  | 'onScroll'
  | 'onLayout'
  | 'scrollEventThrottle'
  | 'stickyHeaderIndices'
  | 'keyboardShouldPersistTaps'
  | 'contentContainerStyle'
> &
  GdScreenScrollShape & {
    ref?: Ref<ComponentRef<typeof ScrollView>>;
    children: ReactNode;
    /** Where the content ends: clear of the phone's dock (the default), of a pinned action bar, or at its last row. */
    foot?: GdScreenScrollFoot;
  };

/**
 * Web: the one scrolling column of a Glass Deck screen (shared 9.33). It fills the column the screen places and
 * owns the rest (`gd-screen-scroll-web-css.ts`): no scroll bar, contained overscroll, the bottom space, square
 * corners at rest and the pinned glass's radius on its top corners only while `pinned`. It takes no `style` and
 * forwards only the props it names, so a screen cannot round it (O314).
 */
export const GdScreenScroll = ({
  ref,
  children,
  foot = 'dock',
  wide = false,
  pinned = false,
  pinRadius,
  onScroll,
  onLayout,
  scrollEventThrottle,
  stickyHeaderIndices,
  keyboardShouldPersistTaps,
  contentContainerStyle,
}: GdScreenScrollProps) => {
  // On phone web inside a `GdScreen` the document scrolls: the screen's handlers and ref follow it.
  const scroll = useGdDocumentScroll({ ref, onScroll, onLayout });
  return (
    <>
      <style href={GD_SCREEN_SCROLL_STYLE_HREF} precedence="default">
        {gdScreenScrollWebCss()}
      </style>
      <ScrollView
        ref={scroll.ref}
        onScroll={scroll.onScroll}
        onLayout={scroll.onLayout}
        scrollEventThrottle={scrollEventThrottle}
        stickyHeaderIndices={stickyHeaderIndices}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        contentContainerStyle={contentContainerStyle}
        showsVerticalScrollIndicator={false}
        {...({
          dataSet: {
            gdScroll: foot,
            gdWide: wide ? '' : undefined,
            gdPin: pinned && pinRadius !== undefined ? String(pinRadius) : undefined,
          },
        } as object)}
      >
        {children}
      </ScrollView>
    </>
  );
};
