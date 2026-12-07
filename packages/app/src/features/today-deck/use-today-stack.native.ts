import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import { useWindowDimensions, type View } from 'react-native';
import type { DeckClient } from './today-deck-data';
import type { Release } from './today-deck-drag';
import { STACK } from './today-deck-layout';
import type { Leave } from './use-card-face.native';
import type { DragShared } from './use-card-gesture.native';
import { useCardKeys } from './use-card-keys';
import { useCardTurn } from './use-card-turn.native';
import type { DeckMove, Moment } from './use-deck-state';

export type StackEnv = {
  queue: readonly DeckClient[];
  move: DeckMove;
  moment: Moment | null;
  entrance: number;
  reduced: boolean;
  busy: boolean;
  /** The week ring, where a done card flies (5.7). */
  ring: RefObject<ComponentRef<typeof View> | null>;
  drag: DragShared;
  act: () => void;
  skip: (speed: number, slope: number) => void;
  jump: (id: string) => void;
  say: (text: string) => void;
};

/** `key`: the card's identity (`use-card-keys.ts`) and its React key. */
export type StackCard = {
  key: string;
  client: DeckClient;
  depth: number;
  gone: boolean;
  deal: boolean;
  leave: Leave | null;
};

type Exit = { client: DeckClient; depth: number; leave: Leave };

const GONE_MS = 300;
const FLY_REMOVE_MS = 220;

/**
 * Native: the stack (design.md 3.5, 5.3, 5.5 to 5.9): which cards are drawn (the top four and any still
 * leaving), how each leaves (a fade, the throw, the flight into the ring), and the turn. Each card runs its
 * own drag; the stack decides what a release does. Web: `use-today-stack.ts`.
 */
export const useTodayStack = (env: StackEnv) => {
  const { height: windowHeight } = useWindowDimensions();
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
    leaving: { key: string; kind: Leave['kind'] }[];
  }>({ key: '', cards: [], leaving: [] });
  if (shown.key !== keptKey) {
    const leaveOf = (id: string): Leave =>
      env.move.kind === 'skip' && env.move.id === id
        ? { kind: 'fling', speed: env.move.speed, slope: env.move.slope }
        : env.moment?.id === id
          ? { kind: 'fly' }
          : { kind: 'gone' };
    const left = shown.cards
      .filter((s) => !keys.includes(s.key))
      .map((s) => ({ ...s, leave: leaveOf(s.client.id) }));
    setShown({
      key: keptKey,
      cards: kept.map((client, depth) => ({ key: keyOf(client.id), client, depth })),
      leaving: left.map((s) => ({ key: s.key, kind: s.leave.kind })),
    });
    setExits((old) => {
      const next = new Map([...old].filter(([k]) => !keys.includes(k)));
      for (const s of left) next.set(s.key, { client: s.client, depth: s.depth, leave: s.leave });
      return next;
    });
  }
  const turn = useCardTurn(env.queue[0] ?? null, env.reduced, env.busy, env.say, env.entrance);

  const drop = (id: string) =>
    setExits((old) => {
      const next = new Map(old);
      next.delete(id);
      return next;
    });

  // A leaving card's removal must not be cancelled by the next change; timers stop only on unmount.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // A fade or a flight is dropped on a timer; the throw drops its own card when it lands.
  useLayoutEffect(() => {
    for (const { key, kind } of shown.leaving)
      if (kind !== 'fling')
        timers.current.push(setTimeout(() => drop(key), kind === 'fly' ? FLY_REMOVE_MS : GONE_MS));
    // Runs when the top four change; `shown.leaving` was worked out in that render.
  }, [keptKey]);

  const cards: StackCard[] = [
    ...kept.map((client, depth) => ({
      key: keyOf(client.id),
      client,
      depth,
      gone: false,
      deal: dealt.ids.has(keyOf(client.id)) && dealt.n === env.entrance,
      leave: null,
    })),
    ...[...exits]
      .filter(([key]) => !keys.includes(key))
      .map(([key, e]) => ({
        key,
        client: e.client,
        depth: e.depth,
        gone: e.leave.kind === 'gone',
        deal: false,
        leave: e.leave,
      })),
  ];

  return {
    cards,
    turn,
    windowHeight,
    drop,
    onRelease: (r: Release, dir: 1 | -1) => {
      if (r.kind === 'turn') turn.turn(dir);
      else if (r.kind === 'act') env.act();
      else if (r.kind === 'skip') env.skip(r.speed, r.slope);
    },
  };
};
