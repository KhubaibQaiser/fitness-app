'use client';

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { faceOffset, placeFace, type CardRegistry } from './today-card-registry';
import { SAY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { DRAG, flingTarget, flingTiming, type Release } from './today-deck-drag';
import { STACK, type DeckBand } from './today-deck-layout';
import { transitionCss } from './today-motion-style';
import type { ViewHandle } from './today-view-handle';
import { useCardDrag } from './use-card-drag';
import { useCardKeys } from './use-card-keys';
import { useCardTurn } from './use-card-turn';
import type { DeckMove, Moment } from './use-deck-state';

/** `key`: the card's identity (`use-card-keys.ts`), its React key and its registry entry. */
export type StackCard = {
  key: string;
  client: DeckClient;
  depth: number;
  gone: boolean;
  deal: boolean;
};

export type StackEnv = {
  queue: readonly DeckClient[];
  move: DeckMove;
  moment: Moment | null;
  entrance: number;
  /** The width band: the top card turns over for its back on the phone and in desktop's two panes (2.5). */
  band: DeckBand;
  /** The last entrance whose card was nudged (5.6). */
  nudged: { current: number };
  reduced: boolean;
  busy: boolean;
  scrolls: boolean;
  /** The week ring, where a done card flies (5.7). */
  ring: RefObject<HTMLElement | null>;
  light: RefObject<HTMLElement | null>;
  skipButton: RefObject<HTMLElement | null>;
  goButton: RefObject<HTMLElement | null>;
  act: () => void;
  skip: (speed: number, slope: number) => void;
  jump: (id: string) => void;
  say: (text: string) => void;
};

type Exit = { client: DeckClient; depth: number; kind: 'gone' | 'fling' | 'fly' };

const GONE_MS = 300;
const FLY_REMOVE_MS = 220;

/**
 * The stack (design.md 3.5, 5.3, 5.5 to 5.9): which cards are drawn (the top four and any still leaving),
 * how each leaves (a fade, the throw, the flight into the ring), the drag and the turn.
 */
export const useTodayStack = (env: StackEnv) => {
  const [registry] = useState<CardRegistry>(() => new Map());
  const deck = useRef<ViewHandle>(null);
  const keyOf = useCardKeys(env.move);
  const kept = env.queue.slice(0, STACK.kept);
  const keys = kept.map((c) => keyOf(c.id));
  const keptKey = keys.join(',');
  const [exits, setExits] = useState<Map<string, Exit>>(() => new Map());
  const [dealt, setDealt] = useState<{ n: number; ids: Set<string> }>({ n: -1, ids: new Set() });
  if (dealt.n !== env.entrance) setDealt({ n: env.entrance, ids: new Set(keys) });

  // Cards that left the top four keep drawing while they leave. Worked out in the render that drops them,
  // so a leaving card is never unmounted and remounted: the throw starts from where the finger left it.
  const [shown, setShown] = useState<{
    key: string;
    cards: Pick<StackCard, 'key' | 'client' | 'depth'>[];
    leaving: string[];
  }>({ key: '', cards: [], leaving: [] });
  if (shown.key !== keptKey) {
    const left = shown.cards.filter((s) => !keys.includes(s.key));
    setShown({
      key: keptKey,
      cards: kept.map((client, depth) => ({ key: keyOf(client.id), client, depth })),
      leaving: left.map((s) => s.key),
    });
    setExits((old) => {
      const next = new Map([...old].filter(([k]) => !keys.includes(k)));
      for (const s of left) {
        const kind =
          env.move.kind === 'skip' && env.move.id === s.client.id
            ? 'fling'
            : env.moment?.id === s.client.id
              ? 'fly'
              : 'gone';
        next.set(s.key, { client: s.client, depth: s.depth, kind });
      }
      return next;
    });
  }
  const turn = useCardTurn(
    registry,
    keyOf,
    env.queue[0] ?? null,
    env.band,
    env.reduced,
    env.say,
    env.entrance,
    env.nudged,
  );

  // A leaving card's removal must not be cancelled by the next change; timers stop only on unmount.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // How each card that just left goes: the throw is written to its face, then it is dropped.
  useLayoutEffect(() => {
    for (const key of shown.leaving) {
      const exit = exits.get(key);
      if (exit === undefined) throw new Error(`[today] the leaving card ${key} is not drawn`);
      const parts = registry.get(key);
      let ms = GONE_MS;
      if (exit.kind === 'fling' && env.move.kind === 'skip' && parts !== undefined) {
        // The throw (5.5): flung to 60% of the window above, the next card up in the same frame.
        const from = faceOffset(parts.face);
        const to = flingTarget(from, window.innerHeight, env.move.speed, env.move.slope);
        const timing = flingTiming(Math.hypot(to.x - from.x, to.y - from.y), env.move.speed);
        parts.face.style.transition = env.reduced
          ? transitionCss('fade', true)
          : `transform ${timing.ms}ms ${timing.easing},opacity ${timing.ms}ms ease-in`;
        parts.card.style.zIndex = '30';
        if (!env.reduced) placeFace(parts.face, to.x, to.y, to.r, 1);
        parts.face.style.opacity = '0';
        parts.act.style.opacity = '0';
        parts.skip.style.opacity = '0';
        ms = timing.ms + DRAG.removeAfterMs;
      } else if (exit.kind === 'fly') ms = FLY_REMOVE_MS;
      timers.current.push(
        setTimeout(
          () =>
            setExits((old) => {
              const next = new Map(old);
              next.delete(key);
              return next;
            }),
          ms,
        ),
      );
    }
    // Runs when the top four change; `shown.leaving` and the exits were worked out in that render.
  }, [keptKey]);

  // The done moment's flight (5.7, 260 ms): the card's point at 50% across and 80% down lands on the ring.
  useLayoutEffect(() => {
    if (env.moment?.phase !== 'fly') return;
    const parts = registry.get(keyOf(env.moment.id));
    const ring = env.ring.current;
    if (parts === undefined || ring === null) return;
    const a = parts.card.getBoundingClientRect();
    const b = ring.getBoundingClientRect();
    parts.card.style.zIndex = '30';
    parts.face.style.transition = transitionCss('fly', env.reduced);
    placeFace(
      parts.face,
      b.left + b.width / 2 - a.left - a.width / 2,
      b.top + b.height / 2 - (a.top + a.height * 0.8),
      14,
      0.1,
    );
    parts.face.style.opacity = '0';
  }, [env.moment, registry, keyOf, env.ring, env.reduced]);

  const cards: StackCard[] = [
    ...kept.map((client, depth) => ({
      key: keyOf(client.id),
      client,
      depth,
      gone: false,
      deal: dealt.ids.has(keyOf(client.id)) && dealt.n === env.entrance,
    })),
    ...[...exits]
      .filter(([key]) => !keys.includes(key))
      .map(([key, e]) => ({
        key,
        client: e.client,
        depth: e.depth,
        gone: e.kind === 'gone',
        deal: false,
      })),
  ];
  const top = env.queue[0];

  useCardDrag(deck as unknown as RefObject<HTMLElement | null>, {
    registry,
    front: top === undefined ? null : keyOf(top.id),
    blocked: env.busy,
    reduced: env.reduced,
    canTurn: env.band !== 'three',
    canSkip: env.queue.length > 1,
    scrolls: env.scrolls,
    light: env.light.current,
    skipButton: env.skipButton.current,
    goButton: env.goButton.current,
    onStart: turn.land,
    onPeekTap: (key: string) => {
      const tapped = cards.find((s) => s.key === key);
      // A card unmounting in this same frame has no client to bring up.
      if (tapped !== undefined) env.jump(tapped.client.id);
    },
    onRelease: (r: Release, dir: 1 | -1) => {
      if (r.kind === 'turn') turn.turn(dir, true);
      else if (r.kind === 'act') env.act();
      else if (r.kind === 'skip') env.skip(r.speed, r.slope);
    },
  });

  return { deck, registry, cards, turn, say: SAY };
};
