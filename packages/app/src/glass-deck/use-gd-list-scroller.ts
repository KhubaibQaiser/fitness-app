'use client';

import { useRef, type ComponentRef } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from 'react-native';
import type { GdListLayout } from '@gymos/ui';
import { useGdListWindow } from './use-gd-list-window';

/** A screen's own listeners, called after the window has heard the event. */
export type GdListScrollerListeners = {
  onScroll?: ((e: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined;
  onLayout?: ((e: LayoutChangeEvent) => void) | undefined;
};

/**
 * The Glass Deck list scroller's logic, shared by the Clients and Today lists: the window of rows to draw
 * (`useGdListWindow`), the scroll view's ref (the scrubber, keys and the wheel read it) and `bind`, the scroll
 * view props that wire the two together. Scroll events are throttled at 16 ms and the bar is hidden.
 */
export const useGdListScroller = (count: number, layout: GdListLayout, viewportHeight: number) => {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const win = useGdListWindow(count, layout, viewportHeight);
  return {
    ...win,
    ref,
    /** A jump the code makes: the window moves with it, so the rows at the new place are drawn at once. */
    scrollTo: (top: number) => {
      win.moveTo(top);
      ref.current?.scrollTo({ y: top, animated: false });
    },
    bind: (own: GdListScrollerListeners = {}) => ({
      ref,
      scrollEventThrottle: 16,
      showsVerticalScrollIndicator: false,
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        win.onScroll(e);
        own.onScroll?.(e);
      },
      onLayout: (e: LayoutChangeEvent) => {
        win.onLayout(e);
        own.onLayout?.(e);
      },
    }),
  };
};

export type GdListScrollerModel = ReturnType<typeof useGdListScroller>;
