'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, gdRowHeight, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import type { GdListLayout } from '@gymos/ui';
import { CLIENTS_MOTION, clientsEndDelay, clientsReflow } from './clients-motion';

type Drawn = readonly { id: string; index: number }[];

/**
 * Web: the rows' motion (design.md 7.1, 7.4). When the first answer lands the first 16 rows enter in list order,
 * 28 ms apart, on the layout spring, and "End of the list" fades in after them. When a new search, chip or
 * order lands (`listKey` changes), rows that stayed slide from their old place and new ones fade in, 70 ms in;
 * the end line comes last. A row that left is cut, not faded out. Scrolling moves nothing. Reduced motion:
 * nothing moves. `register(id)` is the ref of a row's box; `end` the end line's.
 */
export const useClientsRowMotion = (
  listKey: string | null,
  drawn: Drawn,
  count: number,
  layout: GdListLayout,
  reduced: boolean,
) => {
  const els = useRef(new Map<string, HTMLElement>());
  const end = useRef<HTMLElement | null>(null);
  const seen = useRef<{ key: string | null; places: Map<string, number> }>({
    key: null,
    places: new Map(),
  });

  useLayoutEffect(() => {
    const before = seen.current;
    seen.current = { key: listKey, places: new Map(drawn.map((d) => [d.id, d.index])) };
    if (reduced || listKey === null || listKey === before.key) return;
    const fade = (el: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) =>
      el.animate(frames, { fill: 'backwards', ...timing });
    if (before.key === null) {
      const { enter, end: endLine } = CLIENTS_MOTION;
      const spring = {
        duration: gdSpringCurve('layout').durationMs,
        easing: gdSpringEasing('layout'),
      };
      for (const { id, index } of drawn) {
        if (index >= enter.rows) continue;
        const el = els.current.get(id);
        el?.animate([{ opacity: 0, translate: `0 ${enter.dy}px`, scale: enter.scale }, {}], {
          ...spring,
          delay: index * enter.stepMs,
          fill: 'backwards',
        });
      }
      if (end.current !== null)
        fade(end.current, [{ opacity: 0 }, {}], {
          duration: endLine.fadeMs,
          delay: clientsEndDelay(count),
        });
      return;
    }
    const { reflow } = CLIENTS_MOTION;
    const h = gdRowHeight(layout);
    for (const move of clientsReflow(before.places, drawn)) {
      const el = els.current.get(move.id);
      if (el === undefined) continue;
      if (move.kind === 'slide')
        fade(el, [{ translate: `0 ${move.rows * h}px` }, {}], {
          duration: reflow.slideMs,
          delay: reflow.waitMs,
          easing: cssBezier(GD_BEZIER.out),
        });
      else
        fade(el, [{ opacity: 0, scale: reflow.arriveScale }, {}], {
          duration: reflow.arriveMs,
          delay: reflow.waitMs,
        });
    }
    if (end.current !== null)
      fade(end.current, [{ opacity: 0 }, { opacity: 0, offset: reflow.endHidden }, {}], {
        duration: reflow.endMs,
      });
  });

  // One ref callback per id for the screen's life, so a render does not detach and re-attach every row's ref.
  const refs = useRef(new Map<string, (node: unknown) => void>());
  const register = useCallback((id: string) => {
    const known = refs.current.get(id);
    if (known !== undefined) return known;
    const ref = (node: unknown) => {
      if (node === null) {
        els.current.delete(id);
        refs.current.delete(id);
      } else els.current.set(id, node as HTMLElement);
    };
    refs.current.set(id, ref);
    return ref;
  }, []);
  return { register, end };
};
