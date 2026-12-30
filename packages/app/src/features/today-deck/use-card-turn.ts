'use client';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { gdSpringCurve, gdSpringEasing } from '@gymos/ui';
import type { CardRegistry } from './today-card-registry';
import { SAY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import type { DeckBand } from './today-deck-layout';
import type { ViewHandle } from './today-view-handle';

/** The nudge that shows the card turns: once per entrance on the phone, 1 s after the deal (5.6). */
const NUDGE = { afterMs: 1000, ms: 600, deg: 10 } as const;

type Turning = { id: string; back: boolean; dir: 1 | -1; byTouch: boolean };
type TurnRefs = Record<'a' | 'b', { current: ViewHandle | null }>;
type TurnFocus = FocusOptions & { focusVisible?: boolean };

const focus = (ref: { current: ViewHandle | null }, byTouch: boolean) => {
  if (!(ref.current instanceof HTMLElement)) return;
  const options: TurnFocus = { preventScroll: true, ...(byTouch ? { focusVisible: false } : {}) };
  ref.current.focus(options);
};

/**
 * Web, phone only: the top card turns over to show its back (design.md 5.6). While it turns both sides draw
 * on frozen glass and the face runs the turn spring, growing 5% at the half; the lift and the glints follow.
 * Reduced motion swaps the sides on the 120 ms crossfade. A drag starting mid-turn lands it at once.
 */
export const useCardTurn = (
  registry: CardRegistry,
  /** A client's card key in the registry (`use-card-keys.ts`). */
  keyOf: (id: string) => string,
  front: DeckClient | null,
  /** The width band. The card turns on the phone and in desktop's two panes, not beside the detail pane (2.5). */
  band: DeckBand,
  reduced: boolean,
  say: (text: string) => void,
  entrance: number,
  /** The last entrance that was nudged. The screen holds it: the stack mounts again when the window crosses 1024. */
  nudgedRef: RefObject<number>,
) => {
  const turns = band !== 'three';
  const [backOf, setBackOf] = useState<string | null>(null);
  const [turning, setTurning] = useState<Turning | null>(null);
  const [turned, setTurned] = useState<Turning | null>(null);
  // When the window crosses 1024 or 1168 a turned card is turned back (2.5), and a turn under way is dropped.
  const [bandSeen, setBandSeen] = useState(band);
  if (bandSeen !== band) {
    setBandSeen(band);
    setBackOf(null);
    setTurning(null);
  }
  const [refs] = useState<TurnRefs>(() => ({
    a: { current: null },
    b: { current: null },
  }));
  const running = useRef<Animation[]>([]);
  const frontId = front?.id ?? null;
  // A card shows its back only while it is the top card where the layout turns it; anything else turns it face up.
  const flipped = turns && bandSeen === band && backOf !== null && backOf === frontId;

  const settle = (t: Turning) => {
    setBackOf(t.back ? t.id : null);
    setTurned(t);
  };

  const finish = (t: Turning) => {
    running.current.forEach((a) => a.cancel());
    running.current = [];
    setTurning(null);
    settle(t);
  };

  useLayoutEffect(
    function focusTurnedCardSide() {
      if (turned !== null) focus(turned.back ? refs.b : refs.a, turned.byTouch);
    },
    [turned, refs],
  );

  const animateTurn = useEffectEvent((turning: Turning) => {
    const parts = registry.get(keyOf(turning.id));
    if (parts === undefined) {
      finish(turning);
      return;
    }
    const from = turning.back ? 0 : 180;
    const to = turning.back ? 180 * turning.dir : 0;
    const timing = { duration: gdSpringCurve('turn').durationMs, easing: gdSpringEasing('turn') };
    const face = parts.face.animate(
      [
        { transform: `rotateY(${from}deg) scale(1)` },
        { transform: `rotateY(${(from + to) / 2}deg) scale(1.05)`, offset: 0.5 },
        { transform: `rotateY(${to}deg) scale(1)` },
      ],
      timing,
    );
    parts.shadow.style.display = 'block';
    running.current = [
      face,
      parts.lift.animate([{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], timing),
      parts.glintA.animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.4 }, { opacity: 0 }], timing),
      parts.glintB.animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.6 }, { opacity: 0 }], timing),
    ];
    face.finished.then(
      () => {
        parts.shadow.style.display = 'none';
        finish(turning);
      },
      (error: unknown) => {
        parts.shadow.style.display = 'none';
        // A cancelled turn (landed by a drag, or the card left) rejects with AbortError; that is expected.
        if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
      },
    );
  });
  useLayoutEffect(
    function playCardTurn() {
      if (turning !== null) animateTurn(turning);
    },
    [turning, registry],
  );

  // A turn the band change dropped stops drawing; its `finished` rejects with AbortError, handled above.
  useEffect(
    function cancelCardTurnOnBandExit() {
      return () => {
        running.current.forEach((a) => a.cancel());
        running.current = [];
      };
    },
    [band],
  );

  // Keep the card and registry from the deal even if the top card changes before the timer fires.
  const readNudge = useEffectEvent(() => ({ frontId, nudgedRef, registry, keyOf }));
  useEffect(
    function scheduleCardTurnNudge() {
      const { frontId, nudgedRef, registry, keyOf } = readNudge();
      if (!turns || reduced || entrance === 0 || frontId === null || nudgedRef.current === entrance)
        return undefined;
      const t = setTimeout(() => {
        if (nudgedRef.current === entrance) return;
        nudgedRef.current = entrance;
        registry
          .get(keyOf(frontId))
          ?.face.animate(
            [
              { transform: 'rotateY(0deg)' },
              { transform: `rotateY(${-NUDGE.deg}deg)` },
              { transform: 'rotateY(0deg)' },
            ],
            { duration: NUDGE.ms, easing: gdSpringEasing('turn') },
          );
      }, NUDGE.afterMs);
      return () => clearTimeout(t);
      // Once per entrance: the top card at the deal is nudged, later top cards are not.
    },
    [entrance, turns, reduced],
  );

  return {
    refs,
    id: frontId,
    flipped,
    turning: turning !== null,
    turn: (dir: 1 | -1, byTouch = false) => {
      if (!turns || front === null || turning !== null) return;
      nudgedRef.current = entrance;
      const t: Turning = { id: front.id, back: !flipped, dir, byTouch };
      say(SAY.turned(front.name, t.back));
      if (reduced) {
        settle(t);
        return;
      }
      setTurning(t);
    },
    land: () => {
      if (turning !== null) finish(turning);
    },
  };
};
