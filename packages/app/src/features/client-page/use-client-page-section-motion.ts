'use client';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { cssBezier, GD_BEZIER, gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import {
  CLIENT_PAGE_SECTIONS,
  sectionRegions,
  type ClientPageSection,
  type Regions,
} from './client-page-section';
import { leave } from './client-page-section-leave';

const ORDER: readonly ClientPageSection[] = CLIENT_PAGE_SECTIONS.map((x) => x.id);
/** The new blocks arrive from 24 px on the side they lie on, on the control spring at its settle time. */
const ARRIVE_PX = 24;
const BLOCKS = '.pg>.r-main';

/** A move cut short by a newer change, which runs its own: nothing more to do. */
const cancelled = (error: unknown) => {
  if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
};

/**
 * The section change (design 7.5, shared 10.11): the control moves at once; the old section's blocks leave over 90 ms;
 * then the new section is placed, the steps and the figure fold away or open on the layout spring (a region that goes
 * stays drawn while it folds), and the new blocks arrive from the side they lie on.
 * A new change cancels the pending one. Reduced motion: an instant swap.
 */
export const useClientPageSectionMotion = (
  root: RefObject<HTMLElement | null>,
  initial: ClientPageSection,
  reduced: boolean,
  onPlaced: () => void,
) => {
  const [shown, setShown] = useState(initial);
  const [folding, setFolding] = useState<Regions>({ step: false, fig: false });
  const was = useRef(initial);
  const dir = useRef(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heights = useRef({ step: 0, fig: 0 });

  const all = (sel: string) => [...(root.current?.querySelectorAll<HTMLElement>(sel) ?? [])];
  const one = (sel: string) => root.current?.querySelector<HTMLElement>(sel) ?? null;
  const settle = (els: HTMLElement[]) =>
    els.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));

  useEffect(function clearPendingSectionOnUnmount() {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  const lay = () => ({
    duration: gdSpringCurve('layout').durationMs,
    easing: gdSpringEasing('layout'),
  });
  const CLOSED = { height: '0px', opacity: 0, marginTop: '0px', paddingTop: '0px' };
  /** A region opens from nothing, or folds from the height it had; it clips while it moves. */
  const fold = (sel: string, open: boolean, h0: number, then: () => void) => {
    const el = one(sel);
    if (el === null) return;
    settle([el]);
    el.style.overflow = 'hidden';
    const run = open
      ? el.animate([CLOSED, { height: `${el.offsetHeight}px`, opacity: 1 }], lay())
      : el.animate([{ height: `${h0}px`, opacity: 1 }, CLOSED], { ...lay(), fill: 'forwards' });
    run.finished.then(() => {
      el.style.overflow = '';
      then();
    }, cancelled);
  };

  const go = (from: ClientPageSection, to: ClientPageSection) => {
    if (timer.current !== null) clearTimeout(timer.current);
    const place = () => {
      timer.current = null;
      const a = sectionRegions(from);
      const b = sectionRegions(to);
      heights.current = {
        step: one('.pg>.r-step')?.offsetHeight ?? 0,
        fig: one('.pg>.r-fig')?.offsetHeight ?? 0,
      };
      // Set with the new section, so a region that goes stays mounted for its fold.
      setFolding(
        reduced ? { step: false, fig: false } : { step: a.step && !b.step, fig: a.fig && !b.fig },
      );
      setShown(to);
    };
    if (!reduced) dir.current = ORDER.indexOf(to) > ORDER.indexOf(from) ? 1 : -1;
    leave({
      timer,
      dir: dir.current,
      easing: cssBezier(GD_BEZIER.scriptIn),
      blocks: () => all(BLOCKS),
      reduced,
      to,
      shown,
      place,
    });
  };

  const animatePlacedSection = useEffectEvent((shown: ClientPageSection) => {
    const from = was.current;
    if (from === shown) return;
    was.current = shown;
    onPlaced();
    const blocks = all(BLOCKS);
    // A block React kept from the old section still holds its leaving frame.
    settle(blocks);
    if (reduced) return;
    for (const el of blocks)
      el.animate(
        [
          { opacity: 0, transform: `translateX(${dir.current * ARRIVE_PX}px)` },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: gdSpringCurve('control').durationMs,
          easing: gdSpringEasing('control'),
          fill: 'backwards',
        },
      );
    const a = sectionRegions(from);
    const b = sectionRegions(shown);
    const none = () => undefined;
    if (b.step && !a.step) fold('.pg>.r-step', true, 0, none);
    if (b.fig && !a.fig) fold('.pg>.r-fig', true, 0, none);
    if (folding.step)
      fold('.pg>.r-step', false, heights.current.step, () =>
        setFolding((f) => ({ ...f, step: false })),
      );
    if (folding.fig)
      fold('.pg>.r-fig', false, heights.current.fig, () =>
        setFolding((f) => ({ ...f, fig: false })),
      );
  });
  useLayoutEffect(
    function playPlacedSection() {
      animatePlacedSection(shown);
    },
    [shown],
  );

  return { shown, folding, go };
};
