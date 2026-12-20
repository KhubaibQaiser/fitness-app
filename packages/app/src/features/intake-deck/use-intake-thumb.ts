'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * The sliding thumb of a choice (shared 9.1, intake 5.6): sized and placed on the chosen button. From nothing
 * chosen it is placed at once, with no slide from a corner, and fades in over 240 ms; after that it slides on the
 * control spring. When the track changes size (the window crosses 1024, a font loads) it is placed again without a
 * slide, as the shared thumb does on a resize. With nothing chosen it is at opacity 0.
 */
export const useIntakeThumb = (index: number | null, key: string) => {
  const track = useRef<HTMLElement | null>(null);
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 });
  const [size, setSize] = useState(0);
  const shown = useRef(false);
  const lastSize = useRef(0);
  useLayoutEffect(() => {
    const el = track.current;
    if (el === null) return undefined;
    // The track's own box (MDN, ResizeObserver): a new width re-measures the buttons.
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setSize(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const button = index === null ? null : track.current?.querySelectorAll('button')[index];
    if (button === undefined || button === null) {
      shown.current = false;
      setStyle((s) => ({ ...s, opacity: 0 }));
      return;
    }
    const resized = lastSize.current !== size;
    lastSize.current = size;
    const place: CSSProperties = {
      width: button.offsetWidth,
      height: button.offsetHeight,
      transform: `translate(${String(button.offsetLeft)}px,${String(button.offsetTop)}px)`,
      opacity: 1,
    };
    // From nothing chosen, or after a resize: only the opacity transitions, so the thumb does not slide.
    setStyle(shown.current && !resized ? place : { ...place, transitionProperty: 'opacity' });
    shown.current = true;
  }, [index, key, size]);
  return { track, style };
};
