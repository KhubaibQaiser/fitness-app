'use client';

import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps, type ViewStyle } from 'react-native';
import type { GdListScrollerListeners, GdListScrollerModel } from './use-gd-list-scroller';

// Web: the list does not chain its overscroll to the page (Clients design.md 3.1); not a React Native style.
const CONTAIN = { overscrollBehavior: 'contain' } as unknown as ViewStyle;

export type GdListScrollerProps = GdListScrollerListeners &
  Pick<
    ScrollViewProps,
    'stickyHeaderIndices' | 'keyboardShouldPersistTaps' | 'contentContainerStyle'
  > & {
    scroller: GdListScrollerModel;
    style?: ViewStyle;
    children: ReactNode;
  };

/**
 * The Glass Deck list scroller: the scroll box under a Clients or Today list tray. The caller chooses its box
 * (`style`: its own box under fixed rows, or the whole column) and passes the tray as children.
 */
export const GdListScroller = ({
  scroller,
  style,
  onScroll,
  onLayout,
  children,
  ...rest
}: GdListScrollerProps) => (
  <ScrollView {...rest} {...scroller.bind({ onScroll, onLayout })} style={[style, CONTAIN]}>
    {children}
  </ScrollView>
);
