'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * The sliding thumb of a choice (shared 9.1, intake 5.6): sized and placed on the chosen button. From nothing
 * chosen it is placed at once, with no slide from a corner, and fades in over 240 ms; after that it slides on the
 * control spring. With nothing chosen it is at opacity 0. `key` re-measures when the buttons' words change.
 */
export const useIntakeThumb = (index: number | null, key: string) => {
  const track = useRef<HTMLElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 });
  const shown = useRef(false);
  useLayoutEffect(() => {
    const el = track.current;
    const button = index === null ? null : el?.querySelectorAll('button')[index];
    if (button === undefined || button === null) {
      shown.current = false;
      setStyle((s) => ({ ...s, opacity: 0 }));
      return;
    }
    const place: CSSProperties = {
      width: button.offsetWidth,
      height: button.offsetHeight,
      transform: `translate(${String(button.offsetLeft)}px,${String(button.offsetTop)}px)`,
      opacity: 1,
    };
    // From nothing chosen: no transform, width or height transition, so it does not slide in from a corner.
    setStyle(shown.current ? place : { ...place, transitionProperty: 'opacity' });
    shown.current = true;
  }, [index, key]);
  return { track, style };
};
