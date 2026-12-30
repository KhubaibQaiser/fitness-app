import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';
import type { DeckClient } from './today-deck-data';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  gdSpringCurve: () => ({ durationMs: 600 }),
  gdSpringEasing: () => 'linear',
}));

const client = { id: 'c1', name: 'Demo client 1' } as DeckClient;
const nudges = vi.fn();
const part = {
  animate: () => ({ finished: new Promise(() => undefined), cancel: () => undefined }),
};
const face = {
  animate: (frames: { transform: string }[]) => {
    if (frames[1]?.transform === 'rotateY(-10deg)') nudges();
    return part.animate();
  },
};
const registry = {
  get: () => ({ face, lift: part, glintA: part, glintB: part, shadow: { style: {} } }),
} as never;

type Band = 'phone' | 'two' | 'three';
const setup = async (reduced: boolean) => {
  const { useCardTurn } = await import('./use-card-turn');
  const nudged = { current: 0 };
  return (band: Band, entrance = 1) => {
    const turn = render(() =>
      useCardTurn(
        registry,
        (id) => id,
        client,
        band,
        reduced,
        () => undefined,
        entrance,
        nudged,
      ),
    );
    commit();
    return turn;
  };
};

class FakeElement {
  focus = vi.fn();
}

beforeEach(() => {
  vi.stubGlobal('HTMLElement', FakeElement);
  resetRuntime();
  nudges.mockReset();
  vi.useFakeTimers();
});
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the card turn across the width bands (Today 2.5)', () => {
  it('a turned card is turned back when the window leaves the two-pane band and comes back', async () => {
    const at = await setup(true);
    at('two').turn(1);
    expect(at('two').flipped).toBe(true);
    expect(at('three').flipped).toBe(false);
    // Back under 1168: it was turned back on the crossing, so it shows its front.
    expect(at('two').flipped).toBe(false);
  });

  it('a turned card is turned back when the window crosses 1024', async () => {
    const at = await setup(true);
    at('phone').turn(1);
    expect(at('phone').flipped).toBe(true);
    expect(at('two').flipped).toBe(false);
  });

  it('the nudge plays once per entrance, not on every crossing', async () => {
    const at = await setup(false);
    at('two');
    vi.advanceTimersByTime(1000);
    expect(nudges).toHaveBeenCalledTimes(1);
    at('three');
    at('two');
    vi.advanceTimersByTime(1000);
    expect(nudges).toHaveBeenCalledTimes(1);
    // The next entrance nudges again.
    at('two', 2);
    vi.advanceTimersByTime(1000);
    expect(nudges).toHaveBeenCalledTimes(2);
  });
});

describe('focus after a turn (B40)', () => {
  const turned = async (byTouch?: boolean) => {
    const at = await setup(true);
    const back = new FakeElement();
    const turn = at('phone');
    turn.turn(1, byTouch);
    Object.assign(turn.refs.b, { current: back });
    at('phone');
    return back.focus;
  };

  it('asks for no ring when a touch on the card turned it', async () => {
    expect(await turned(true)).toHaveBeenCalledWith({ preventScroll: true, focusVisible: false });
  });

  it("leaves the ring to the browser when the turn button's press turned it", async () => {
    expect(await turned()).toHaveBeenCalledWith({ preventScroll: true });
  });
});

describe('a turn before the nudge (Today 5.6)', () => {
  it('does not nudge while the card turns', async () => {
    const at = await setup(false);
    at('phone').turn(1);
    at('phone');
    vi.advanceTimersByTime(1000);
    expect(nudges).not.toHaveBeenCalled();
  });

  it('does not nudge a card that already shows its back', async () => {
    const at = await setup(false);
    at('phone').turn(1);
    at('phone').land();
    expect(at('phone').flipped).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(nudges).not.toHaveBeenCalled();
  });
});
