'use client';

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { ScrollView } from 'react-native';

/** The phone token row's geometry (design.md 2.1, 3.4): 44 px tokens, 12 apart, padded 12 16. */
export const TOKEN_ROW = { size: 44, gap: 12, padX: 16, padY: 12, ring: 6 } as const;

/** Where the current-client ring sits for the token at `index`: 6 px outside the token (3.4). */
export const ringBox = (index: number) => ({
  x: TOKEN_ROW.padX + index * (TOKEN_ROW.size + TOKEN_ROW.gap) - TOKEN_ROW.ring,
  top: TOKEN_ROW.padY - TOKEN_ROW.ring,
  size: TOKEN_ROW.size + TOKEN_ROW.ring * 2,
});

/** `scrollLeft` that puts the token's centre at the row's middle (`token left - row width / 2 + 22`). */
export const centredScroll = (index: number, rowWidth: number) =>
  Math.max(0, TOKEN_ROW.padX + index * (TOKEN_ROW.size + TOKEN_ROW.gap) - rowWidth / 2 + 22);

/**
 * The ring follows the current token and the row scrolls it to the middle (smooth; instant under reduced
 * motion). The ring jumps to place on first layout and slides after (5.1: controls jump on first layout).
 */
export const useTokenRow = (index: number, reduced: boolean) => {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [settled, setSettled] = useState(false);

  useEffect(function enableTokenRowMotionAfterFirstFrame() {
    const raf = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(
    function centerCurrentToken() {
      if (index < 0 || width === 0) return;
      scroll.current?.scrollTo({ x: centredScroll(index, width), animated: settled && !reduced });
    },
    [index, width, settled, reduced],
  );

  return { scroll, settled, onLayout: (w: number) => setWidth(w) };
};
