'use client';

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { faceOffset, placeFace, type CardRegistry } from './today-card-registry';
import { SAY } from './today-deck-copy';
import type { DeckClient } from './today-deck-data';
import { DRAG, flingTarget, flingTiming, type Release } from './today-deck-drag';
import { STACK } from './today-deck-layout';
import { transitionCss } from './today-motion-style';
import type { ViewHandle } from './today-view-handle';
import { useCardDrag } from './use-card-drag';
import { useCardTurn } from './use-card-turn';
import type { DeckMove, Moment } from './use-deck-state';

export type StackCard = { client: DeckClient; depth: number; gone: boolean; deal: boolean };

export type StackEnv = {
  queue: readonly DeckClient[];
  move: DeckMove;
  moment: Moment | null;
  entrance: number;
  phone: boolean;
  reduced: boolean;
  busy: boolean;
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
  const kept = env.queue.slice(0, STACK.kept);
  const keptKey = kept.map((c) => c.id).join(',');
  const [exits, setExits] = useState<Map<string, Exit>>(() => new Map());
  const [dealt, setDealt] = useState<{ n: number; ids: Set<string> }>({ n: -1, ids: new Set() });
  if (dealt.n !== env.entrance) setDealt({ n: env.entrance, ids: new Set(kept.map((c) => c.id)) });

  const prev = useRef<{
    ids: string[];
    depth: Map<string, number>;
    clients: Map<string, DeckClient>;
  }>({
    ids: [],
    depth: new Map(),
    clients: new Map(),
  });
  const turn = useCardTurn(
    registry,
    env.queue[0] ?? null,
    env.phone,
    env.reduced,
    env.say,
    env.entrance,
  );

  // A leaving card's removal must not be cancelled by the next change; timers stop only on unmount.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Cards that left the top four keep drawing while they leave.
  useLayoutEffect(() => {
    const ids = kept.map((c) => c.id);
    const left = prev.current.ids.filter((id) => !ids.includes(id));
    if (left.length > 0 || ids.some((id) => exits.has(id))) {
      setExits((old) => {
        const next = new Map([...old].filter(([id]) => !ids.includes(id)));
        for (const id of left) {
          const client = prev.current.clients.get(id);
          if (client === undefined) continue;
          const kind =
            env.move.kind === 'skip' && env.move.id === id
              ? 'fling'
              : env.moment?.id === id
                ? 'fly'
                : 'gone';
          next.set(id, { client, depth: prev.current.depth.get(id) ?? 0, kind });
        }
        return next;
      });
    }
    for (const id of left) {
      const parts = registry.get(id);
      let ms = GONE_MS;
      if (env.move.kind === 'skip' && env.move.id === id && parts !== undefined) {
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
      } else if (env.moment?.id === id) ms = FLY_REMOVE_MS;
      timers.current.push(
        setTimeout(
          () =>
            setExits((old) => {
              const next = new Map(old);
              next.delete(id);
              return next;
            }),
          ms,
        ),
      );
    }
    prev.current = {
      ids,
      depth: new Map(kept.map((c, d) => [c.id, d])),
      clients: new Map(kept.map((c) => [c.id, c])),
    };
    // Runs when the top four change; the move and moment at that time say how a card left.
  }, [keptKey]);

  // The done moment's flight (5.7, 260 ms): the card's point at 50% across and 80% down lands on the ring.
  useLayoutEffect(() => {
    if (env.moment?.phase !== 'fly') return;
    const parts = registry.get(env.moment.id);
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
  }, [env.moment, registry, env.ring, env.reduced]);

  useCardDrag(deck as unknown as RefObject<HTMLElement | null>, {
    registry,
    front: env.queue[0]?.id ?? null,
    blocked: env.busy,
    reduced: env.reduced,
    canTurn: env.phone,
    canSkip: env.queue.length > 1,
    light: env.light.current,
    skipButton: env.skipButton.current,
    goButton: env.goButton.current,
    onStart: turn.land,
    onPeekTap: env.jump,
    onRelease: (r: Release, dir: 1 | -1) => {
      if (r.kind === 'turn') turn.turn(dir);
      else if (r.kind === 'act') env.act();
      else if (r.kind === 'skip') env.skip(r.speed, r.slope);
    },
  });

  const cards: StackCard[] = [
    ...kept.map((client, depth) => ({
      client,
      depth,
      gone: false,
      deal: dealt.ids.has(client.id) && dealt.n === env.entrance,
    })),
    ...[...exits.values()]
      .filter((e) => !kept.some((k) => k.id === e.client.id))
      .map((e) => ({
        client: e.client,
        depth: e.depth,
        gone: e.kind === 'gone',
        deal: false,
      })),
  ];

  return { deck, registry, cards, turn, say: SAY };
};
