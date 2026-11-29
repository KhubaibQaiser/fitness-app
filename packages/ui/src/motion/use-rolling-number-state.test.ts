import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRollingNumberState } from './use-rolling-number-state';

// A minimal stand-in for React's hook slots, so the hook can be "rendered" in node: state persists
// between calls, effects run at once, and `reduced` plays the system setting.
const react = vi.hoisted(() => ({ slots: [] as unknown[], index: 0, reduced: false }));

vi.mock('react', async (original) => {
  const actual = await original<typeof React>();
  const slot = <T>(init: () => T): [T, (next: T | ((prev: T) => T)) => void] => {
    const i = react.index;
    react.index += 1;
    if (!(i in react.slots)) react.slots[i] = init();
    const set = (next: T | ((prev: T) => T)) => {
      react.slots[i] =
        typeof next === 'function' ? (next as (prev: T) => T)(react.slots[i] as T) : next;
    };
    return [react.slots[i] as T, set];
  };
  return {
    ...actual,
    useState: <T>(init: T | (() => T)) =>
      slot(() => (typeof init === 'function' ? (init as () => T)() : init)),
    useRef: <T>(init: T) => slot(() => ({ current: init }))[0],
    useEffect: (effect: () => void) => effect(),
  };
});

vi.mock('./use-reduced-motion', () => ({ useReducedMotion: () => react.reduced }));

const render = (value: number) => {
  react.index = 0;
  return useRollingNumberState(value, String, true);
};

describe('useRollingNumberState: the change wash', () => {
  beforeEach(() => {
    react.slots = [];
    react.reduced = false;
  });

  it('gives no wash on mount or on a re-render with the same value', () => {
    react.reduced = true;
    expect(render(128).washKey).toBe(0);
    expect(render(128).washKey).toBe(0);
  });

  it('gives no wash when reduced motion switches on and the value stays the same', () => {
    expect(render(128).washKey).toBe(0);
    react.reduced = true;
    expect(render(128).washKey).toBe(0);
    expect(render(128).washKey).toBe(0);
  });

  it('gives one wash per new value under reduced motion, and rolls instead with motion on', () => {
    react.reduced = true;
    render(128);
    expect(render(129).washKey).toBe(1);
    expect(render(129).washKey).toBe(1);
    expect(render(200).washKey).toBe(2);
    react.reduced = false;
    const rolled = render(201);
    expect(rolled.washKey).toBe(2);
    expect(rolled.roll).toBe(true);
  });
});
