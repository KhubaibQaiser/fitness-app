'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { haptic } from '@gymos/platform';
import { SAY } from './today-deck-copy';
import type { DeckData, DeckWeek } from './today-deck-data';
import {
  backed,
  deckMode,
  deckQueue,
  filtered,
  jumped,
  markedDone,
  merged,
  settle,
  skipped,
  type DeckFilter,
  type DeckState,
} from './today-deck-queue';

/** The done moment's clock (Today 5.7), the wait before it on return (O215) and the ring's wait (5.8). */
export const MOMENT = {
  afterReturnMs: 200,
  flyAt: 260,
  doneAt: 480,
  removeAt: 700,
  heroWaitMs: 460,
  /** The entrance settles by about this; a moment never starts during the deal. */
  entranceMs: 700,
} as const;

/** What moved the stack last, so the leaving card knows how to go. */
export type DeckMove =
  | { kind: 'skip'; id: string; speed: number; slope: number; n: number }
  | { kind: 'done'; id: string; n: number }
  | { kind: 'other'; n: number };

export type Moment = { id: string; phase: 'stamp' | 'fly' };
export type RingAt = { at: 'header' | 'hero'; fly: boolean; n: number };

// The deck's place survives leaving Today for an action and coming back, so the card is as it was (O215).
let saved: { cur: string | null; filter: DeckFilter; done: string[] } | null = null;

const freshState = (data: DeckData, startFilter: DeckFilter | null): DeckState => {
  const known = new Set(data.clients.map((c) => c.id));
  return settle({
    clients: data.clients,
    done: new Set((saved?.done ?? []).filter((id) => !known.has(id))),
    filter: startFilter ?? saved?.filter ?? 'all',
    cur: saved?.cur ?? null,
  });
};

/** `startFilter`: a dev fixture's opening filter (it wins over the saved place); null for live data. */
export const useDeckState = (
  data: DeckData | null,
  reduced: boolean,
  startFilter: DeckFilter | null = null,
) => {
  const [deck, setDeck] = useState<DeckState | null>(null);
  const [entrance, setEntrance] = useState(0);
  const [move, setMove] = useState<DeckMove>({ kind: 'other', n: 0 });
  const [moment, setMoment] = useState<Moment | null>(null);
  const [week, setWeek] = useState<DeckWeek | null>(null);
  const [bump, setBump] = useState(0);
  const [pop, setPop] = useState<{ id: string; n: number } | null>(null);
  const [ring, setRing] = useState<RingAt>({ at: 'header', fly: false, n: 0 });
  // The hero's line and button rise once the ring has landed on the stage (4.3, 5.8 step 3).
  const [heroIn, setHeroIn] = useState(false);
  const [say, setSay] = useState('');
  const gone = useRef<string[]>([]);
  const enteredAt = useRef(0);
  const deckRef = useRef<DeckState | null>(null);
  useLayoutEffect(
    function syncCommittedDeck() {
      deckRef.current = deck;
    },
    [deck],
  );

  useEffect(() => {
    if (deck !== null) saved = { cur: deck.cur, filter: deck.filter, done: [...deck.done] };
  }, [deck]);

  const n = useRef(0);
  const next = () => (n.current += 1);

  const finishDone = useCallback(
    (id: string, live: boolean) => {
      const before = deckRef.current;
      if (before === null) return;
      const after = markedDone(before, id);
      const name = before.clients.find((c) => c.id === id)?.name ?? '';
      const nextUp = deckQueue(after)[0]?.name ?? null;
      // Several clients can leave in one answer: each next call must start from this one's result.
      deckRef.current = after;
      setDeck(after);
      setMove({ kind: 'done', id, n: next() });
      setPop({ id, n: next() });
      if (live) setSay(SAY.done(name, nextUp));
      if (data !== null) {
        // The step that clears the day is held back until the ring reaches the stage (5.8).
        if (deckMode(after) !== 'cleared' || reduced) setWeek(data.week);
        setBump((b) => b + 1);
      }
    },
    [data, reduced],
  );

  // Data in: the first answer deals the deck; later answers merge (O215, O224).
  useEffect(() => {
    if (data === null) return;
    const current = deckRef.current;
    if (current === null) {
      const first = freshState(data, startFilter);
      setDeck(first);
      setWeek(data.week);
      setEntrance((e) => e + 1);
      enteredAt.current = Date.now();
      setHeroIn(false);
      setRing({ at: deckMode(first) === 'cleared' ? 'hero' : 'header', fly: !reduced, n: next() });
      return;
    }
    const result = merged(current, data.clients);
    const wasCleared = deckMode(current) === 'cleared';
    setDeck(result.state);
    if (result.gone.length === 0) setWeek(data.week);
    gone.current = [...gone.current, ...result.gone];
    if (wasCleared && deckMode(result.state) !== 'cleared')
      setRing({ at: 'header', fly: !reduced, n: next() });
  }, [data, reduced, startFilter]);

  // The moment's timers live past re-renders (each step changes state); they stop only on unmount.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const running = useRef(false);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );
  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  // Clients who left the data: the top one gets the done moment, the rest are done at once.
  useEffect(() => {
    if (deck === null || running.current || gone.current.length === 0) return;
    const top = deckQueue(deck)[0]?.id;
    const id = gone.current.find((g) => g === top);
    const quiet = gone.current.filter((g) => g !== id);
    gone.current = [];
    for (const q of quiet) finishDone(q, false);
    if (id === undefined) return;
    running.current = true;
    const wait = Math.max(MOMENT.afterReturnMs, enteredAt.current + MOMENT.entranceMs - Date.now());
    later(() => {
      if (reduced) {
        running.current = false;
        finishDone(id, true);
        return;
      }
      haptic('success');
      setMoment({ id, phase: 'stamp' });
      later(() => setMoment({ id, phase: 'fly' }), MOMENT.flyAt);
      later(() => finishDone(id, true), MOMENT.doneAt);
      later(() => {
        running.current = false;
        setMoment(null);
      }, MOMENT.removeAt);
    }, wait);
  }, [deck, moment, finishDone, reduced]);

  // The day is cleared: the ring flies to the stage 460 ms after the last done moment, then the held step lands.
  const cleared = deck !== null && deckMode(deck) === 'cleared';
  useEffect(() => {
    if (!cleared || ring.at === 'hero') return undefined;
    const t = setTimeout(
      () => {
        setHeroIn(false);
        setRing({ at: 'hero', fly: !reduced, n: next() });
      },
      reduced ? 0 : MOMENT.heroWaitMs,
    );
    return () => clearTimeout(t);
  }, [cleared, ring.at, reduced]);

  const onRingLanded = useCallback(() => {
    if (data !== null) setWeek(data.week);
    if (deckRef.current !== null && deckMode(deckRef.current) === 'cleared') {
      setHeroIn(true);
      setSay(SAY.clear);
      haptic('drop');
    }
  }, [data]);

  const busy = moment !== null && moment.phase === 'stamp';
  const update = (fn: (s: DeckState) => DeckState, line: (s: DeckState) => string | null) => {
    const s = deckRef.current;
    if (s === null || busy) return;
    const after = fn(s);
    if (after === s) return;
    setDeck(after);
    const text = line(after);
    if (text !== null) setSay(text);
  };

  return {
    deck,
    entrance,
    move,
    moment,
    week,
    bump,
    pop,
    ring,
    heroIn,
    say,
    /** Puts a line in the live region (the turn says which side shows). */
    announce: setSay,
    onRingLanded,
    busy: moment !== null,
    skip: (speed = 0, slope = 0) => {
      const s = deckRef.current;
      if (s === null || moment !== null) return;
      const q = deckQueue(s);
      const top = q[0];
      const after = skipped(s);
      if (top === undefined || after === s) return;
      setDeck(after);
      setMove({ kind: 'skip', id: top.id, speed, slope, n: next() });
      setSay(SAY.skipped(deckQueue(after)[0]?.name ?? ''));
    },
    back: () => {
      setMove({ kind: 'other', n: next() });
      update(backed, (a) => SAY.back(deckQueue(a)[0]?.name ?? ''));
    },
    jump: (id: string) => {
      setMove({ kind: 'other', n: next() });
      update(
        (s) => jumped(s, id),
        (a) => SAY.up(a.clients.find((c) => c.id === id)?.name ?? ''),
      );
    },
    filter: (f: DeckFilter) => {
      setMove({ kind: 'other', n: next() });
      update(
        (s) => (s.filter === f ? s : filtered(s, f)),
        () => null,
      );
    },
  };
};
