import { afterEach, expect, it, vi } from 'vitest';
import { useListRowExit } from './use-list-row-exit';

const hooks = vi.hoisted(() => {
  const effects: (() => (() => void) | undefined)[] = [];
  const dependencies: (readonly unknown[] | undefined)[] = [];
  const committed: { callback?: () => void } = {};
  const ref: { current?: () => void } = {};
  return { effects, dependencies, committed, ref };
});

vi.mock('react', () => ({
  useEffect(effect: () => (() => void) | undefined, dependencies?: readonly unknown[]) {
    hooks.effects.push(effect);
    hooks.dependencies.push(dependencies);
  },
  useEffectEvent(callback: () => void) {
    hooks.committed.callback = callback;
    return () => hooks.committed.callback?.();
  },
  useRef(callback: () => void) {
    hooks.ref.current ??= callback;
    return hooks.ref;
  },
}));

afterEach(() => {
  hooks.effects.length = 0;
  hooks.dependencies.length = 0;
  delete hooks.committed.callback;
  delete hooks.ref.current;
  vi.useRealTimers();
});

it('calls the newly committed handler at the original exit deadline', () => {
  vi.useFakeTimers();
  const previous = vi.fn();
  const latest = vi.fn();
  useListRowExit(true, 140, previous);
  for (const effect of hooks.effects.splice(0)) effect();
  vi.advanceTimersByTime(139);
  useListRowExit(true, 140, latest);
  vi.advanceTimersByTime(1);
  expect(previous).not.toHaveBeenCalled();
  expect(latest).toHaveBeenCalledOnce();
  expect(hooks.dependencies).toEqual([
    [true, 140],
    [true, 140],
  ]);
});
