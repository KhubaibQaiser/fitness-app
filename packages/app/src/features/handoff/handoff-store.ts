import type { ReactNode } from 'react';
import type { HandoffTodayState } from './handoff-spec';

/**
 * The hand-off's one state, shared by the auth screen (which moves the panel) and Today (which is measured
 * and starts its entrance under it). `pending`: sign-in succeeded and the check is drawing while Today's
 * route loads. `arriving`: the hold is over and Today may draw; it says what it has in its first frame, and
 * that starts the clock. `flying`: the move, from `startedAt`. Back to `idle` on landing.
 */
export type HandoffPhase = 'idle' | 'pending' | 'arriving' | 'flying';

export type HandoffToday = {
  /** The top card's slot, measured when the move starts; null with no card to become. */
  slot: object | null;
  /** Today's stage: everything of Today around it arrives under the panel. */
  stage: object | null;
  state: HandoffTodayState;
  /** What the panel shows for that state: the card's face, or Today's skeleton. */
  face: ReactNode;
  /** Today's line for the live region, once it knows who needs the coach; null before. */
  line: string | null;
};

export type HandoffSnapshot = {
  phase: HandoffPhase;
  /** The clock's time when the move started, the hand-off's 0 ms and its animations' start time; null unless flying. */
  startedAt: number | null;
  /** `now()` of the last landing, for what must outlast it (the skeleton's minimum time). */
  landedAt: number | null;
  today: HandoffToday | null;
  /** Too late for the data to land as the card (`dataBy`): Today draws its skeleton under the panel. */
  late: boolean;
};

const IDLE: HandoffSnapshot = {
  phase: 'idle',
  startedAt: null,
  landedAt: null,
  today: null,
  late: false,
};

export const createHandoffStore = (now: () => number) => {
  let snap = IDLE;
  // Today may draw when the hold after success is over and its route has mounted, whichever is last.
  let held = false;
  let route = false;
  const listeners = new Set<() => void>();
  const set = (next: HandoffSnapshot) => {
    snap = next;
    listeners.forEach((l) => l());
  };
  const maybeStart = () => {
    if (snap.phase === 'pending' && held && route) set({ ...snap, phase: 'arriving' });
  };
  return {
    get: () => snap,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Sign-in succeeded. False when a hand-off is already under way: it never plays twice. */
    begin: (): boolean => {
      if (snap.phase !== 'idle') return false;
      held = false;
      set({ ...IDLE, phase: 'pending' });
      maybeStart();
      return true;
    },
    /** The hold after success is over (7.8). */
    release: () => {
      held = true;
      maybeStart();
    },
    /** Today's route is mounted, or gone. */
    setRoute: (mounted: boolean) => {
      route = mounted;
      maybeStart();
    },
    /** Today says what it has; ignored outside a hand-off. Its first word starts the move: the slot can be measured. */
    setToday: (today: HandoffToday) => {
      if (snap.phase === 'arriving') set({ ...snap, phase: 'flying', startedAt: now(), today });
      else if (snap.phase === 'flying') set({ ...snap, today });
    },
    /** The first frame after the lift: its time is the clock's zero, for the timers as for the animations. */
    rezero: (zero: number) => {
      if (snap.phase === 'flying') set({ ...snap, startedAt: zero });
    },
    /** `dataBy` has passed. */
    setLate: () => {
      if (snap.phase === 'flying' && !snap.late) set({ ...snap, late: true });
    },
    /** The move is over: the real card (or the skeleton) has the box. Also the resize and reduced-motion cut. */
    land: () => {
      if (snap.phase !== 'flying') return;
      set({ ...IDLE, landedAt: now() });
    },
    /** A fault after the answer: the form opens again (auth-flow). */
    cancel: () => {
      if (snap.phase !== 'idle') set(IDLE);
    },
    /**
     * Today is drawing under the arriving panel: from the frame it first draws in (its parts mount before it
     * has said what it has, so the clock reads 0 for them) until the landing.
     */
    under: (): boolean => snap.phase === 'arriving' || snap.phase === 'flying',
    /** Ms since the move started; 0 when none is flying. */
    elapsed: (): number => (snap.startedAt === null ? 0 : now() - snap.startedAt),
  };
};

export type HandoffStore = ReturnType<typeof createHandoffStore>;

/**
 * The app's one hand-off. Its clock is the document's timeline, the time of the frame being drawn: Web
 * Animations start from that time, so the clock's zero is the animations' zero (not `performance.now()`,
 * which runs on inside a frame).
 */
export const handoffStore = createHandoffStore(() =>
  typeof document === 'undefined' ? 0 : Number(document.timeline.currentTime ?? 0),
);
