// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardParts, CardRegistry } from './today-card-registry';
import type { DeckClient } from './today-deck-data';
import type { DeckBand } from './today-deck-layout';
import { useCardTurn } from './use-card-turn';

vi.mock('@gymos/ui', () => ({
  gdSpringCurve: () => ({ durationMs: 600 }),
  gdSpringEasing: () => 'linear',
}));

const makeClient = (id: string): DeckClient => ({
  id,
  name: 'Demo client',
  kind: 'due',
  days: 0,
  figure: null,
  reason: 'Check-in due',
  peek: 'Due',
  href: '/clients',
  startsCheckIn: false,
  weights: [],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [],
  weighIns: [],
  plan: null,
});

const makeParts = () => {
  const nudge = vi.fn();
  const animate = vi.fn((frames: Keyframe[]) => {
    if (frames[1]?.transform === 'rotateY(-10deg)') nudge();
    return { finished: new Promise(() => undefined), cancel: vi.fn() };
  });
  const faceAnimate = vi.fn(animate);
  const part = (animation = animate) => {
    const el = document.createElement('section');
    Object.defineProperty(el, 'animate', { value: animation });
    return el;
  };
  const parts: CardParts = {
    card: part(),
    face: part(faceAnimate),
    sideA: part(),
    sideB: part(),
    shadow: part(),
    lift: part(),
    glintA: part(),
    glintB: part(),
    act: part(),
    skip: part(),
  };
  return { parts, nudge, faceAnimate };
};

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('section'));
  vi.useFakeTimers();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const setup = (reduced: boolean) => {
  const first = makeClient('c1');
  const second = makeClient('c2');
  const a = makeParts();
  const b = makeParts();
  const registry: CardRegistry = new Map([
    [first.id, a.parts],
    [second.id, b.parts],
  ]);
  const nudged = { current: 0 };
  let turn: ReturnType<typeof useCardTurn> | undefined;
  const Harness = ({
    band,
    entrance,
    client,
  }: {
    band: DeckBand;
    entrance: number;
    client: DeckClient;
  }) => {
    turn = useCardTurn(
      registry,
      (id) => id,
      client,
      band,
      reduced,
      () => undefined,
      entrance,
      nudged,
    );
    return null;
  };
  const draw = (band: DeckBand, entrance = 1, client = first) => {
    act(() => root.render(createElement(Harness, { band, entrance, client })));
  };
  const read = () => {
    if (turn === undefined) throw new Error('Card turn is not mounted');
    return turn;
  };
  return {
    draw,
    read,
    first,
    second,
    firstNudge: a.nudge,
    secondNudge: b.nudge,
    faceAnimate: a.faceAnimate,
    shadow: a.parts.shadow,
  };
};

describe('the card turn across the width bands (Today 2.5)', () => {
  it('turns a card back when the window leaves the two-pane band and comes back', () => {
    const { draw, read } = setup(true);
    draw('two');
    act(() => read().turn(1));
    expect(read().flipped).toBe(true);
    draw('three');
    expect(read().flipped).toBe(false);
    draw('two');
    expect(read().flipped).toBe(false);
  });

  it('turns a card back when the window crosses 1024', () => {
    const { draw, read } = setup(true);
    draw('phone');
    act(() => read().turn(1));
    expect(read().flipped).toBe(true);
    draw('two');
    expect(read().flipped).toBe(false);
  });

  it('plays the nudge once per entrance across width changes', () => {
    const { draw, firstNudge } = setup(false);
    draw('two');
    advance(1000);
    expect(firstNudge).toHaveBeenCalledOnce();
    draw('three');
    draw('two');
    advance(1000);
    expect(firstNudge).toHaveBeenCalledOnce();
    draw('two', 2);
    advance(1000);
    expect(firstNudge).toHaveBeenCalledTimes(2);
  });

  it('nudges the card from the deal even if the top changes in the same entrance', () => {
    const { draw, second, firstNudge, secondNudge } = setup(false);
    draw('two');
    advance(500);
    draw('two', 1, second);
    advance(499);
    expect(firstNudge).not.toHaveBeenCalled();
    advance(1);
    expect(firstNudge).toHaveBeenCalledOnce();
    expect(secondNudge).not.toHaveBeenCalled();
  });
});

describe('focus after a turn (B40)', () => {
  const turned = (byTouch?: boolean) => {
    const { draw, read } = setup(true);
    const back = document.createElement('button');
    const focus = vi.spyOn(back, 'focus');
    draw('phone');
    Object.assign(read().refs.b, { current: back });
    act(() => read().turn(1, byTouch));
    return focus;
  };

  it('asks for no ring when a touch on the card turned it', () => {
    expect(turned(true)).toHaveBeenCalledWith({ preventScroll: true, focusVisible: false });
  });

  it("leaves the ring to the browser when the turn button's press turned it", () => {
    expect(turned()).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe('card turn animation cleanup', () => {
  it('hides the shadow and lands on the back when the turn finishes', async () => {
    const { draw, read, faceAnimate, shadow } = setup(false);
    const cancel = vi.fn();
    faceAnimate.mockReturnValueOnce({ finished: Promise.resolve(), cancel });
    draw('phone');
    act(() => read().turn(1));
    expect(shadow.style.display).toBe('block');

    await act(() => Promise.resolve());
    expect(shadow.style.display).toBe('none');
    expect(read().turning).toBe(false);
    expect(read().flipped).toBe(true);
    expect(cancel).toHaveBeenCalledOnce();
  });

  it('hides the shadow without landing the turn when the width band cancels it', async () => {
    const { draw, read, faceAnimate, shadow } = setup(false);
    const cancel = vi.fn<() => void>();
    const finished = new Promise<void>((_resolve, reject) => {
      cancel.mockImplementation(() => reject(new DOMException('Turn cancelled', 'AbortError')));
    });
    faceAnimate.mockReturnValueOnce({ finished, cancel });
    draw('phone');
    act(() => read().turn(1));
    expect(shadow.style.display).toBe('block');

    draw('two');
    await act(() => Promise.resolve());
    expect(cancel).toHaveBeenCalledOnce();
    expect(shadow.style.display).toBe('none');
    expect(read().turning).toBe(false);
    expect(read().flipped).toBe(false);
  });
});

describe('a turn before the nudge (Today 5.6)', () => {
  it('does not nudge while the card turns', () => {
    const { draw, read, firstNudge } = setup(false);
    draw('phone');
    act(() => read().turn(1));
    advance(1000);
    expect(firstNudge).not.toHaveBeenCalled();
  });

  it('does not nudge a card that already shows its back', () => {
    const { draw, read, firstNudge } = setup(false);
    draw('phone');
    act(() => read().turn(1));
    act(() => read().land());
    expect(read().flipped).toBe(true);
    advance(1000);
    expect(firstNudge).not.toHaveBeenCalled();
  });
});
