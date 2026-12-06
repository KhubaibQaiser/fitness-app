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

export type StackCard = {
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
  const kept = env.queue.slice(0, STACK.kept);
  const keptKey = kept.map((c) => c.id).join(',');
  const [exits, setExits] = useState<Map<string, Exit>>(() => new Map());
  const [dealt, setDealt] = useState<{ n: number; ids: Set<string> }>({ n: -1, ids: new Set() });
  if (dealt.n !== env.entrance) setDealt({ n: env.entrance, ids: new Set(kept.map((c) => c.id)) });
  const prev = useRef<{
    ids: string[];
    depth: Map<string, number>;
    clients: Map<string, DeckClient>;
  }>({ ids: [], depth: new Map(), clients: new Map() });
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

  // Cards that left the top four keep drawing while they leave. The throw removes its card when it lands.
  useLayoutEffect(() => {
    const ids = kept.map((c) => c.id);
    const left = prev.current.ids.filter((id) => !ids.includes(id));
    const leaveOf = (id: string): Leave =>
      env.move.kind === 'skip' && env.move.id === id
        ? { kind: 'fling', speed: env.move.speed, slope: env.move.slope }
        : env.moment?.id === id
          ? { kind: 'fly' }
          : { kind: 'gone' };
    if (left.length > 0 || ids.some((id) => exits.has(id))) {
      setExits((old) => {
        const next = new Map([...old].filter(([id]) => !ids.includes(id)));
        for (const id of left) {
          const client = prev.current.clients.get(id);
          if (client === undefined) continue;
          next.set(id, { client, depth: prev.current.depth.get(id) ?? 0, leave: leaveOf(id) });
        }
        return next;
      });
    }
    for (const id of left) {
      const kind = leaveOf(id).kind;
      if (kind !== 'fling')
        timers.current.push(setTimeout(() => drop(id), kind === 'fly' ? FLY_REMOVE_MS : GONE_MS));
    }
    prev.current = {
      ids,
      depth: new Map(kept.map((c, d) => [c.id, d])),
      clients: new Map(kept.map((c) => [c.id, c])),
    };
    // Runs when the top four change; the move and moment at that time say how a card left.
  }, [keptKey]);

  const cards: StackCard[] = [
    ...kept.map((client, depth) => ({
      client,
      depth,
      gone: false,
      deal: dealt.ids.has(client.id) && dealt.n === env.entrance,
      leave: null,
    })),
    ...[...exits.values()]
      .filter((e) => !kept.some((k) => k.id === e.client.id))
      .map((e) => ({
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
