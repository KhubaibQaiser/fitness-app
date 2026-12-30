'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cssBezier, GD_BEZIER, GD_MS, gdSpringEasing } from '@gymos/ui';
import { toolsPaneStuck } from '../tools-pane';
import type { ToolsCalc } from '../use-tools-screen';

const LAYOUT_MS = 492;
/** The deck's blocks rise this far, 40 ms apart; a new calculator's wells 28 ms apart (shared 10.14). */
const RISE_PX = 12;
const DECK_STAGGER_MS = 40;
const WELL_STAGGER_MS = 28;
const HERO_FROM_PX = 6;

type El = HTMLElement | null;

const rise = (els: El[], stagger: number, reduced: boolean) =>
  els.forEach((el, i) =>
    el?.animate(
      reduced
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            { opacity: 0, transform: `translateY(${RISE_PX}px)` },
            { opacity: 1, transform: 'none' },
          ],
      reduced
        ? { duration: GD_MS.reduced, easing: 'linear' }
        : {
            duration: LAYOUT_MS,
            delay: i * stagger,
            easing: gdSpringEasing('layout'),
            fill: 'backwards',
          },
    ),
  );

/** A box takes its new height on the layout spring, clipped while it moves (Tools 7.3). */
const resize = (el: El, from: number | undefined) => {
  if (el === null || from === undefined) return;
  const to = el.getBoundingClientRect().height;
  if (Math.abs(to - from) < 0.5) return;
  el.animate(
    [
      { height: `${from}px`, overflow: 'hidden' },
      { height: `${to}px`, overflow: 'hidden' },
    ],
    { duration: LAYOUT_MS, easing: gdSpringEasing('layout') },
  );
};

/**
 * Tools' motion (design.md 7, shared 10.14): the entrance once the numbers arrive, a calculator change (both
 * panes to their new heights, the new wells rising, the hero and the working fading in), and the results pane's
 * pinned state from the scroller (phone only, never in the error state).
 */
export const useToolsMotion = ({
  ready,
  calc,
  desktop,
  failed,
  reduced,
}: {
  ready: boolean;
  calc: ToolsCalc;
  desktop: boolean;
  failed: boolean;
  reduced: boolean;
}) => {
  const scroll = useRef<HTMLElement>(null);
  const plate = useRef<HTMLElement>(null);
  const res = useRef<HTMLElement>(null);
  const inp = useRef<HTMLElement>(null);
  const hero = useRef<HTMLElement>(null);
  const fold = useRef<HTMLElement>(null);
  const heights = useRef<{ res?: number | undefined; inp?: number | undefined }>({});
  const shown = useRef(false);
  const lastCalc = useRef(calc);
  const [stuck, setStuck] = useState(false);

  useLayoutEffect(function animateToolsPanesAfterLayout() {
    if (!ready) return;
    if (!shown.current) {
      shown.current = true;
      rise([plate.current, res.current, inp.current], DECK_STAGGER_MS, reduced);
    } else if (lastCalc.current !== calc && !reduced) {
      resize(res.current, heights.current.res);
      resize(inp.current, heights.current.inp);
      rise(
        Array.from(inp.current?.children ?? []).filter(
          (c): c is HTMLElement => c instanceof HTMLElement && c.tagName === 'SECTION',
        ),
        WELL_STAGGER_MS,
        false,
      );
      const fadeIn = (el: El, fromPx: number) =>
        el?.animate(
          [
            { opacity: 0, transform: `translateY(${fromPx}px)` },
            { opacity: 1, transform: 'none' },
          ],
          { duration: GD_MS.move, easing: cssBezier(GD_BEZIER.scriptOut) },
        );
      fadeIn(hero.current, HERO_FROM_PX);
      fadeIn(fold.current, 0);
    }
    lastCalc.current = calc;
    heights.current = {
      res: res.current?.getBoundingClientRect().height,
      inp: inp.current?.getBoundingClientRect().height,
    };
  });

  // The pane takes the pinned fill once the scroller has passed the plate and the gap under it (shared 9.34).
  useEffect(
    function trackPinnedResultsWhileScrolling() {
      const el = scroll.current;
      if (el === null) return undefined;
      const onScroll = () => setStuck(toolsPaneStuck(el, plate.current));
      el.addEventListener('scroll', onScroll, { passive: true });
      return () => el.removeEventListener('scroll', onScroll);
    },
    [ready],
  );

  return {
    refs: { scroll, plate, res, inp, hero, fold },
    stuck: stuck && !desktop && !failed,
  };
};
