'use client';

import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';

type Handlers = { begin: (y: number) => void; move: (dy: number) => void; end: () => void };

/**
 * Web: turns the strip's pointer into the scrubber's press, moves and release (9.19). The pointer is captured on
 * a press, so the drag follows it off the strip; `y` is measured from the strip's top, `dy` from the press.
 * Put `ref` on the strip.
 */
export const useGdScrubPointer = (handlers: Handlers) => {
  const ref = useRef<TamaguiElement | null>(null);
  const live = useRef(handlers);
  live.current = handlers;
  useEffect(() => {
    const host = ref.current;
    if (!(host instanceof HTMLElement)) return undefined;
    let y0: number | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      y0 = e.clientY;
      try {
        host.setPointerCapture(e.pointerId);
      } catch {
        // A pointer that already ended cannot be captured; the press still starts the drag on the strip.
      }
      live.current.begin(e.clientY - host.getBoundingClientRect().top);
    };
    const move = (e: PointerEvent) => {
      if (y0 !== null) live.current.move(e.clientY - y0);
    };
    const up = () => {
      if (y0 === null) return;
      y0 = null;
      live.current.end();
    };
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    return () => {
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
    };
  }, []);
  return ref;
};
