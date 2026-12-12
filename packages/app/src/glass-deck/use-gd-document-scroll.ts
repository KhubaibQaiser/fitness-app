'use client';

import { useCallback, useEffect, useState, type ComponentRef, type Ref } from 'react';
import type { LayoutChangeEvent, ScrollView, ScrollViewProps } from 'react-native';
import {
  gdDocumentLayoutEvent,
  gdDocumentScrollEvent,
  gdDocumentScrollTo,
  gdDocumentView,
} from './gd-document-scroll';
import { GD_DOC_MEDIA } from './gd-screen-web-css';

type Node = ComponentRef<typeof ScrollView>;
type Bind = {
  ref: Ref<ComponentRef<typeof ScrollView>> | undefined;
  onScroll: ScrollViewProps['onScroll'] | undefined;
  onLayout: ScrollViewProps['onLayout'] | undefined;
};

const assign = (ref: Bind['ref'], node: Node | null) => {
  if (typeof ref === 'function') ref(node);
  else if (ref) ref.current = node;
};

/**
 * Web: keeps `GdScreenScroll`'s interface when the document is the scroller (ADR-0025). The CSS decides who
 * scrolls by a media query (`gd-screen-web-css.ts`); this follows it: while the scroller does not scroll, the
 * screen's `onScroll` hears the window in React Native's event shape, `onLayout` gets the viewport and the
 * ref's `scrollTo` scrolls the window. Otherwise the scroller is its own and everything passes through.
 */
export const useGdDocumentScroll = ({ ref, onScroll, onLayout }: Bind) => {
  const [node, setNode] = useState<Node | null>(null);
  const [doc, setDoc] = useState(false);
  const bind = useCallback(
    (n: Node | null) => {
      setNode(n);
      assign(ref, n);
    },
    [ref],
  );
  useEffect(() => {
    if (!(node instanceof HTMLElement)) return undefined;
    const media = window.matchMedia(GD_DOC_MEDIA);
    // The shared layer makes the scroller `overflow: clip` (not a scroll container) where the document scrolls.
    const sync = () => setDoc(getComputedStyle(node).overflowY === 'clip');
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [node]);
  useEffect(() => {
    if (!doc || node === null) return undefined;
    // React Native Web puts `scrollTo` on the node; while the window scrolls, it scrolls the window.
    const host = node as unknown as {
      scrollTo: (to?: Parameters<typeof gdDocumentScrollTo>[0]) => void;
    };
    const own = host.scrollTo;
    host.scrollTo = (to) => window.scrollTo(gdDocumentScrollTo(to));
    const scrolled = () =>
      onScroll?.(gdDocumentScrollEvent(gdDocumentView(window), Date.now()) as never);
    const resized = () =>
      onLayout?.(gdDocumentLayoutEvent(gdDocumentView(window), Date.now()) as LayoutChangeEvent);
    resized();
    window.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('resize', resized);
    return () => {
      host.scrollTo = own;
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('resize', resized);
    };
  }, [doc, node, onScroll, onLayout]);
  return doc
    ? { ref: bind, onScroll: undefined, onLayout: undefined }
    : { ref: bind, onScroll, onLayout };
};
