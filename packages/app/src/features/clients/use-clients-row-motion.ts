'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';
import { cssBezier, GD_BEZIER, gdRowHeight, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import type { GdListLayout } from '@gymos/ui';
import {
  CLIENTS_EASE,
  CLIENTS_MOTION,
  clientsEndDelay,
  clientsEnterDy,
  clientsReflow,
  clientsScaleDy,
} from './clients-motion';

type Drawn = readonly { id: string; index: number }[];

/** How far a running slide has a row from its place now, in px (0 at rest). */
const offsetOf = (el: HTMLElement): number => {
  const [, y] = getComputedStyle(el).translate.split(' ');
  return y === undefined ? 0 : Number.parseFloat(y);
};

/**
 * A row that left a re-flow (shared 10.9): a copy of it stays at its old place, out of reach, fading over 90 ms
 * while it scales to .96 over 140, and is removed at 160 ms. React has already taken the row itself out.
 */
const leave = (row: HTMLElement, list: HTMLElement, index: number, h: number) => {
  const { leave: l } = CLIENTS_MOTION.reflow;
  const ghost = row.cloneNode(true) as HTMLElement;
  for (const name of ['id', 'role', 'aria-posinset', 'aria-setsize', 'aria-current'])
    ghost.removeAttribute(name);
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'absolute', top: `${index * h}px`, insetInline: '0' });
  list.append(ghost);
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: l.fadeMs,
    easing: 'ease-out',
    fill: 'forwards',
  });
  ghost.animate([{}, { scale: l.scale, translate: `0 ${clientsScaleDy(index, h)}px` }], {
    duration: l.scaleMs,
    easing: cssBezier(GD_BEZIER[CLIENTS_EASE.leaveScale]),
    fill: 'forwards',
  });
  // If the list unmounts first the copy goes with it, and removing a detached node does nothing.
  setTimeout(() => ghost.remove(), l.removeMs);
};

/**
 * Web: the rows' motion (design.md 7.1, 7.4). When the first answer lands the first 16 rows enter in list order,
 * 28 ms apart, on the layout spring, and "End of the list" fades in after them. When a new search, chip or
 * order lands (`listKey` changes), rows that left fade out at their old place, and 70 ms in the rows that
 * stayed slide from where they are (also from the middle of a slide still running) and new ones fade in; the
 * end line comes last. Scrolling moves nothing. Reduced motion: nothing travels; new rows and the end line fade. `register(id)` is the ref of a
 * row's box, `list` the rows' container, `end` the end line's. `back`: the list is coming back from a client's
 * page (7.8), so its rows are at rest from their first frame and the column's fade brings them in.
 */
export const useClientsRowMotion = (
  listKey: string | null,
  drawn: Drawn,
  count: number,
  layout: GdListLayout,
  reduced: boolean,
  back: boolean,
) => {
  const els = useRef(new Map<string, HTMLElement>());
  const list = useRef<HTMLElement | null>(null);
  const end = useRef<HTMLElement | null>(null);
  const seen = useRef<{
    key: string | null;
    places: Map<string, number>;
    rows: Map<string, HTMLElement>;
  }>({ key: null, places: new Map(), rows: new Map() });
  const slides = useRef(new Map<string, Animation>());

  useLayoutEffect(() => {
    const before = seen.current;
    seen.current = {
      key: listKey,
      places: new Map(drawn.map((d) => [d.id, d.index])),
      rows: new Map(els.current),
    };
    if (listKey === null || listKey === before.key) return;
    if (back && before.key === null) return;
    const fade = (el: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) =>
      el.animate(frames, { fill: 'backwards', ...timing });
    if (reduced) {
      // Nothing travels: no entrance; on a re-flow the new rows and the end line fade in over 120 ms.
      if (before.key === null) return;
      const { endHidden } = CLIENTS_MOTION.reflow;
      const duration = CLIENTS_MOTION.reduced.fadeMs;
      for (const move of clientsReflow(before.places, drawn)) {
        const el = move.kind === 'arrive' ? els.current.get(move.id) : undefined;
        if (el !== undefined) fade(el, [{ opacity: 0 }, {}], { duration });
      }
      if (end.current !== null)
        fade(end.current, [{ opacity: 0 }, { opacity: 0, offset: endHidden }, {}], { duration });
      return;
    }
    const h = gdRowHeight(layout);
    if (before.key === null) {
      const { enter, end: endLine } = CLIENTS_MOTION;
      const spring = {
        duration: gdSpringCurve('layout').durationMs,
        easing: gdSpringEasing('layout'),
      };
      for (const { id, index } of drawn) {
        if (index >= enter.rows) continue;
        const el = els.current.get(id);
        el?.animate(
          [{ opacity: 0, translate: `0 ${clientsEnterDy(index, h)}px`, scale: enter.scale }, {}],
          { ...spring, delay: index * enter.stepMs, fill: 'backwards' },
        );
      }
      if (end.current !== null)
        fade(end.current, [{ opacity: 0 }, {}], {
          duration: endLine.fadeMs,
          delay: clientsEndDelay(count),
          easing: cssBezier(GD_BEZIER[CLIENTS_EASE.end]),
        });
      return;
    }
    const { reflow } = CLIENTS_MOTION;
    const offsets = new Map<string, number>();
    for (const { id } of drawn) {
      const el = els.current.get(id);
      if (el !== undefined) offsets.set(id, offsetOf(el));
    }
    for (const move of clientsReflow(before.places, drawn, offsets)) {
      if (move.kind === 'leave') {
        const row = before.rows.get(move.id);
        // ponytail: a leaver that was itself mid-slide fades from the slide's end, not from where it was;
        // carry its offset here if that ever shows.
        if (row !== undefined && list.current !== null) leave(row, list.current, move.index, h);
        continue;
      }
      const el = els.current.get(move.id);
      if (el === undefined) continue;
      if (move.kind === 'slide') {
        slides.current.get(move.id)?.cancel();
        slides.current.set(
          move.id,
          fade(el, [{ translate: `0 ${move.rows * h + move.offset}px` }, {}], {
            duration: reflow.slideMs,
            delay: reflow.waitMs,
            easing: cssBezier(GD_BEZIER[CLIENTS_EASE.slide]),
          }),
        );
      } else
        fade(
          el,
          [
            {
              opacity: 0,
              scale: reflow.arriveScale,
              translate: `0 ${clientsScaleDy(seen.current.places.get(move.id) ?? 0, h)}px`,
            },
            {},
          ],
          {
            duration: reflow.arriveMs,
            delay: reflow.waitMs,
            easing: cssBezier(GD_BEZIER[CLIENTS_EASE.arrive]),
          },
        );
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
        slides.current.delete(id);
      } else els.current.set(id, node as HTMLElement);
    };
    refs.current.set(id, ref);
    return ref;
  }, []);
  return { register, list, end };
};
