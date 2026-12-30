'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { TamaguiElement } from 'tamagui';

type Handlers = { begin: (y: number) => void; move: (dy: number) => void; end: () => void };

/**
 * Web: turns the strip's pointer into the scrubber's press, moves and release (9.19). The pointer is captured on
 * a press, so the drag follows it off the strip; `y` is measured from the strip's top, `dy` from the press.
 * Put the returned callback ref on the strip: the strip comes and goes with the list (loading, then long enough),
 * so the listeners follow the element, not the first render. While `active` is false (the strip is invisible) a
 * press is ignored. One pointer at a time; losing the strip, its capture or the pointer ends the drag.
 */
export const useGdScrubPointer = (handlers: Handlers, active: boolean) => {
  const [host, setHost] = useState<TamaguiElement | HTMLElement | null>(null);
  const live = useRef({ handlers, active });
  useLayoutEffect(
    function syncPointerHandlers() {
      live.current = { handlers, active };
    },
    [handlers, active],
  );
  useEffect(
    function bindScrubPointerToHost() {
      if (!(host instanceof HTMLElement)) return undefined;
      let drag: { pointerId: number; y0: number } | null = null;
      const down = (e: PointerEvent) => {
        if (e.button !== 0 || drag !== null || !live.current.active) return;
        drag = { pointerId: e.pointerId, y0: e.clientY };
        try {
          host.setPointerCapture(e.pointerId);
        } catch {
          // A pointer that already ended cannot be captured; the press still starts the drag on the strip.
        }
        live.current.handlers.begin(e.clientY - host.getBoundingClientRect().top);
      };
      const move = (e: PointerEvent) => {
        if (drag?.pointerId === e.pointerId) live.current.handlers.move(e.clientY - drag.y0);
      };
      const up = (e: PointerEvent) => {
        if (drag?.pointerId !== e.pointerId) return;
        drag = null;
        live.current.handlers.end();
      };
      host.addEventListener('pointerdown', down);
      host.addEventListener('pointermove', move);
      host.addEventListener('pointerup', up);
      host.addEventListener('pointercancel', up);
      host.addEventListener('lostpointercapture', up);
      return () => {
        host.removeEventListener('pointerdown', down);
        host.removeEventListener('pointermove', move);
        host.removeEventListener('pointerup', up);
        host.removeEventListener('pointercancel', up);
        host.removeEventListener('lostpointercapture', up);
        if (drag !== null) live.current.handlers.end();
      };
    },
    [host],
  );
  return setHost;
};
