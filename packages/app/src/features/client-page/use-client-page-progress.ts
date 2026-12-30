'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import type { ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import type { GdChartModel } from '@gymos/ui';
import {
  checkInsOf,
  progressCaption,
  progressChart,
  progressHandCaption,
  progressLegend,
  progressMetric,
  progressPace,
  progressRange,
  progressRanges,
  progressValueText,
  type ProgressPoint,
  type ProgressRange,
} from './client-page-progress';
import { progressRecord, RECORD_CUT } from './client-page-record';
import { useClientPageTween } from './use-client-page-tween';

/** What the record shows (5.10, O403). */
export const RECORD_FILTERS = [
  { id: 'ci', label: 'Check-ins' },
  { id: 'all', label: 'Everything' },
] as const;

const FILTER_SAY = {
  ci: 'Check-ins only.',
  all: 'Everything: check-ins, other weigh-ins and plan versions.',
} as const;
/** A revealed row sits this far under the pinned parts; it moves when its foot is this close to the bottom (7.11). */
const REVEAL_BOTTOM = 80;
const LOADING_SAY = 'Loading progress.';
const NOTHING_PICKED = 'No check-in picked';
/** A range change (7.11): the replaced parts fade in over 240 ms on `OUT` after 120 ms (a filter change, with no delay); reduced, over 120 ms. */
const FADE_IN = [{ opacity: 0 }, { opacity: 1 }];
const RANGE_FADE = {
  duration: 240,
  delay: 120,
  easing: 'cubic-bezier(.22,1,.36,1)',
  fill: 'backwards',
} as const;
const FILTER_FADE = { ...RANGE_FADE, delay: 0 } as const;
const RANGE_FADE_REDUCED = {
  duration: 120,
  delay: 0,
  easing: 'linear',
  fill: 'backwards',
} as const;
const ERROR_SAY = "Can't load progress.";

/** The progress query as the section reads it: its data, and whether a refetch failed or is running. */
export type ProgressQuery = {
  data: ProgressSeries;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

/**
 * Progress (design 5.8, 5.10, 7.11, 9): the range, the filter, the record's cut, the row that is open and the
 * check-in in hand (one pick, on the chart, in the caption and on its row); the chart as drawn, which tweens on a
 * range change; the scrubber's pointer and keys; the reveal from the chart to a row; the focus moves after
 * "Show {n} more" and "Try again"; and the section's own loading and error, said in the page's live region.
 * The progress series is the page's own query: the page waits for it, so the section's two states are a refetch
 * that failed (the data kept) and the retry after it.
 */
export const useClientPageProgress = ({
  query,
  clientId,
  units,
  reduced,
  scroller,
  say,
}: {
  query: ProgressQuery;
  clientId: string;
  units: UnitPrefs;
  reduced: boolean;
  scroller: RefObject<HTMLElement | null>;
  say: (words: string) => void;
}) => {
  const s = query.data;
  const [picked, setPicked] = useState<ProgressRange>('goal');
  const [everything, setEverything] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  // Where the in-hand mark was last drawn: it keeps its place while it fades out (7.11, "Let go").
  const [held, setHeld] = useState<readonly [number, number]>([0, 0]);
  const [width, setWidth] = useState<number | null>(null);
  const [added, setAdded] = useState(false);
  const [reveal, setReveal] = useState<string | null>(null);
  const root = useRef<HTMLElement | null>(null);
  const scrub = useRef<HTMLElement | null>(null);

  const state = query.isError ? (query.isFetching ? 'loading' : 'error') : 'ok';
  const range = progressRange(s, picked);
  // Memoed on its inputs, so the tween runs only when the chart changes (the in-hand mark is laid on after it).
  const { weight: weightUnit, height: heightUnit, length: lengthUnit } = units;
  const chart = useMemo(
    () => progressChart(s, range, { weight: weightUnit }, everything, width),
    [s, range, weightUnit, everything, width],
  );
  // The chart tweens on a range, filter or data change, not on a new plot width (review of #537, finding 10).
  const drawn = [s, range, weightUnit, everything];
  // The extra marks of "Everything" are not tweened: they take the new filter at once, so their layer is in the page
  // when the fade starts (7.11).
  const { base, marks } = useMemo(() => {
    const marks: Pick<GdChartModel, 'visits' | 'planTicks'> = {};
    if (chart === null) return { base: null, marks };
    const { visits, planTicks, ...rest } = chart.model;
    if (visits !== undefined) marks.visits = visits;
    if (planTicks !== undefined) marks.planTicks = planTicks;
    return { base: rest, marks };
  }, [chart]);
  const tweened = useClientPageTween(base, reduced, drawn);
  const points: readonly ProgressPoint[] = useMemo(() => chart?.points ?? [], [chart]);
  const cis = checkInsOf(s);
  const hand = sel === null ? undefined : cis.find((c) => c.id === sel);
  const point = points.find((p) => p.id === sel);
  const model =
    tweened === null
      ? null
      : {
          ...tweened,
          ...marks,
          inHand: { at: held, opacity: point === undefined ? 0 : 1 },
        };
  const record = useMemo(
    () =>
      progressRecord(
        s,
        clientId,
        { weight: weightUnit, height: heightUnit, length: lengthUnit },
        everything,
        all,
      ),
    [s, clientId, weightUnit, heightUnit, lengthUnit, everything, all],
  );
  /** Takes a check-in in hand (or lets go with null); the mark goes to it at once. */
  const pick = useCallback(
    (id: string | null) => {
      setSel(id);
      const p = id === null ? undefined : points.find((q) => q.id === id);
      if (p !== undefined) setHeld([p.x, p.y]);
    },
    [points],
  );

  // The section's own states are said in the page's polite region (6, WCAG 4.1.3).
  const said = useRef(state);
  useEffect(() => {
    if (said.current === state) return;
    said.current = state;
    if (state === 'loading') say(LOADING_SAY);
    else if (state === 'error') say(ERROR_SAY);
  }, [state]);

  // A range change (7.11): the tick labels, the grid, the check-in marks, the weave and the time labels are replaced
  // and fade in; the line and the paths tween (`useClientPageTween`). A filter change fades the same parts, and the
  // extra marks with them, over 240 ms on `OUT` with no delay.
  const rangeWas = useRef(range);
  const everythingWas = useRef(everything);
  useEffect(() => {
    const rangeChanged = rangeWas.current !== range;
    if (!rangeChanged && everythingWas.current === everything) return;
    rangeWas.current = range;
    everythingWas.current = everything;
    const timing = reduced ? RANGE_FADE_REDUCED : rangeChanged ? RANGE_FADE : FILTER_FADE;
    for (const el of root.current?.querySelectorAll('[data-gdq=fade]') ?? [])
      el.animate(FADE_IN, timing);
  }, [range, everything]);

  // The plot's width places "Today" (open point 23); the scrubber spans the plot.
  useEffect(() => {
    const el = scrub.current;
    if (el === null) return undefined;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [chart === null, state]);

  // "Show {n} more" is gone: focus goes to the first row it added, the 13th check-in (5.10, WCAG 2.4.3).
  useLayoutEffect(() => {
    if (!added) return;
    setAdded(false);
    const rows = Array.from(root.current?.querySelectorAll<HTMLElement>('.qtl>li[data-id]') ?? []);
    rows[RECORD_CUT]?.querySelector<HTMLElement>('.qrw')?.focus();
  }, [added]);

  // From the chart to a row (7.11): the row opens and, when it is not fully in view, sits under the pinned parts.
  useLayoutEffect(() => {
    if (reveal === null) return;
    setReveal(null);
    const li = root.current?.querySelector<HTMLElement>(`.qtl>li[data-id="${reveal}"]`);
    const sc = scroller.current;
    if (li == null || sc === null) return;
    const r = li.getBoundingClientRect();
    const c = sc.getBoundingClientRect();
    const head = parseFloat(getComputedStyle(sc).scrollPaddingTop) || 0;
    if (r.top < c.top + head || r.bottom > c.bottom - REVEAL_BOTTOM)
      sc.scrollTo({
        top: sc.scrollTop + r.top - c.top - head,
        behavior: reduced ? 'auto' : 'smooth',
      });
  }, [reveal]);

  const nearest = (clientX: number): ProgressPoint | null => {
    const r = scrub.current?.getBoundingClientRect();
    if (r === undefined || r.width === 0) return null;
    const x = ((clientX - r.left) / r.width) * 100;
    let best: ProgressPoint | null = null;
    for (const p of points) if (best === null || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    return best;
  };
  const toRow = (id: string) => {
    if (!record.rows.some((r) => r.key === id)) setAll(true);
    setOpen(id);
    pick(id);
    setReveal(id);
  };
  // Stable while nothing opens or closes, so a memoed row redraws only when it is lit or opened (finding 10).
  const letGo = useCallback(() => pick(open), [pick, open]);
  const onRow = useCallback(
    (id: string) => {
      const next = open === id ? null : id;
      setOpen(next);
      pick(next);
    },
    [pick, open],
  );

  const handText = hand === undefined ? null : progressHandCaption(hand, s.today, units);
  return {
    root,
    state,
    goal: s.goal,
    metric: progressMetric(s, units),
    pace: progressPace(s, units),
    legend: chart === null ? [] : progressLegend(s),
    model,
    plotted: points.length > 0,
    caption: progressCaption(s, range),
    hand: handText,
    ranges: progressRanges(s),
    range,
    record,
    filter: everything ? 'all' : 'ci',
    open,
    sel,
    slider: {
      ref: scrub,
      max: Math.max(1, points.length),
      now: point === undefined ? undefined : points.indexOf(point) + 1,
      text:
        hand === undefined || point === undefined
          ? NOTHING_PICKED
          : progressValueText(hand, s.today, units),
      onPointerMove: (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && e.buttons === 0) return;
        const p = nearest(e.clientX);
        if (p !== null) pick(p.id);
      },
      onPointerDown: (e: PointerEvent) => {
        const p = nearest(e.clientX);
        if (p !== null) pick(p.id);
      },
      onPointerLeave: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') letGo();
      },
      onClick: (e: { clientX: number }) => {
        const p = nearest(e.clientX);
        if (p !== null) toRow(p.id);
      },
      onFocus: (e: { target: EventTarget }) => {
        const last = points.at(-1);
        if (
          sel === null &&
          last !== undefined &&
          (e.target as HTMLElement).matches(':focus-visible')
        )
          pick(last.id);
      },
      onBlur: letGo,
      // The page's own arrows change section; on the chart they step through the check-ins (8.2).
      onKeyDown: (e: KeyboardEvent) => {
        const n = points.length;
        if (n === 0) return;
        const i = points.findIndex((p) => p.id === sel);
        const k = e.key;
        const j =
          k === 'ArrowLeft' || k === 'ArrowDown'
            ? Math.max(0, (i < 0 ? n : i) - 1)
            : k === 'ArrowRight' || k === 'ArrowUp'
              ? Math.min(n - 1, i + 1)
              : k === 'Home'
                ? 0
                : k === 'End'
                  ? n - 1
                  : -1;
        const to = j < 0 ? undefined : points[j];
        if (to !== undefined) {
          e.preventDefault();
          e.stopPropagation();
          pick(to.id);
        } else if ((k === 'Enter' || k === ' ') && sel !== null) {
          e.preventDefault();
          e.stopPropagation();
          toRow(sel);
        }
      },
    },
    onRange: (id: string) => {
      setPicked(id as ProgressRange);
      pick(null);
      say(`${progressCaption(s, progressRange(s, id as ProgressRange))}.`);
    },
    onFilter: (id: string) => {
      setEverything(id === 'all');
      say(FILTER_SAY[id === 'all' ? 'all' : 'ci']);
    },
    onRow,
    onRowIn: pick,
    onRowOut: letGo,
    onMore: () => {
      say(`Showing ${record.hidden} more.`);
      setAll(true);
      setAdded(true);
    },
    retry: () => {
      // The button goes with the error: focus waits on the section itself (6, WCAG 2.4.3).
      root.current?.focus({ preventScroll: true });
      void query.refetch();
    },
  };
};

export type ClientPageProgressModel = ReturnType<typeof useClientPageProgress>;
