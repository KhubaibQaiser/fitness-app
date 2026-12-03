import type * as React from 'react';
import type { LayoutAnimationsValues } from 'react-native-reanimated';
import { describe, expect, it, vi } from 'vitest';
import { ListRowMotion } from './list-row-motion';
import { easing } from './tokens';
import { useGroupLineFade, useListRowMotion } from './use-list-row-motion.native';

const motion = vi.hoisted(() => ({ reduced: false }));

vi.mock('./use-reduced-motion', () => ({ useReducedMotion: () => motion.reduced }));
// The fade's end and cancel listeners need a DOM; apps/web's kit-f5e test dispatches them for real.
const fadeEnd = vi.hoisted(() => ({ ref: { current: null }, calls: [] as unknown[][] }));
vi.mock('./use-row-fade-end', () => ({
  useRowFadeEnd: (...args: unknown[]) => {
    fadeEnd.calls.push(args);
    return fadeEnd.ref;
  },
}));
// The hook is called outside a render here, so its memo just runs.
vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useMemo: (make: () => unknown) => make(),
}));
// Reanimated stand-ins that hand back what they were given, so the timing can be read.
vi.mock('react-native-reanimated', () => ({
  Easing: { bezier: (...curve: number[]) => curve },
  FadeOut: {
    duration: (ms: number) => ({
      easing: (curve: number[]) => ({ reduceMotion: (when: string) => ({ ms, curve, when }) }),
    }),
  },
  ReduceMotion: { Never: 'never' },
  withTiming: (to: number, config: object) => ({ to, ...config }),
}));

describe('ListRowMotion on web (F5e)', () => {
  const props = (reduced: boolean) => {
    motion.reduced = reduced;
    return ListRowMotion({ children: 'row' }).props as Record<string, unknown>;
  };

  it('fades a leaving row out and moves the rows below with view transitions', () => {
    expect(props(false)).toMatchObject({
      exit: 'gymos-row-exit',
      update: 'gymos-row-move',
      enter: 'none',
    });
  });

  it('snaps the rows under reduced motion, keeping the leaving fade', () => {
    expect(props(true)).toMatchObject({ exit: 'gymos-row-exit', update: 'none' });
  });

  // Round 7: the exit plays alone, in place, and the caller removes the row when its fade ends.
  const leavingRow = (reduced: boolean, onExited: () => void) => {
    motion.reduced = reduced;
    const transition = ListRowMotion({ children: 'row', leaving: true, onExited });
    const wrapper = (transition.props as { children: React.ReactElement }).children;
    return { transition: transition.props as Record<string, unknown>, wrapper };
  };

  it('keeps a leaving row mounted, fading in place, with no exit of its own', () => {
    const { transition, wrapper } = leavingRow(false, vi.fn());
    expect(transition).toMatchObject({ exit: 'none', update: 'gymos-row-move' });
    expect(wrapper.props).toMatchObject({ className: 'gymos-row-leaving', children: 'row' });
  });

  it("hands the wrapper's fade end and cancel to the caller's onExited", () => {
    const onExited = vi.fn();
    fadeEnd.calls.length = 0;
    const { wrapper } = leavingRow(false, onExited);
    expect(fadeEnd.calls).toEqual([[true, onExited]]);
    // React 19 passes `ref` as a prop.
    expect((wrapper.props as { ref: unknown }).ref).toBe(fadeEnd.ref);
  });

  it('under reduced motion: the leaving fade, then no transition at all (a snap)', () => {
    const { transition, wrapper } = leavingRow(true, vi.fn());
    expect(transition).toMatchObject({ exit: 'none', update: 'none' });
    expect(wrapper.props).toMatchObject({ className: 'gymos-row-leaving' });
  });
});

describe('useListRowMotion on native (F5e)', () => {
  // A row that was 60 px lower and moves up into the gap.
  const values = { currentOriginY: 100, targetOriginY: 40 } as LayoutAnimationsValues;

  it('slides a moved row from where it was, at base with standard easing', () => {
    motion.reduced = false;
    const { exiting, layout } = useListRowMotion();
    expect(exiting).toEqual({ ms: 140, curve: [...easing.exit], when: 'never' });
    expect(layout?.(values)).toEqual({
      initialValues: { transform: [{ translateY: 60 }] },
      animations: {
        transform: [{ translateY: { to: 0, duration: 220, easing: [...easing.standard] } }],
      },
    });
  });

  it('snaps the rows under reduced motion, keeping a 120 ms fade on the leaving row', () => {
    motion.reduced = true;
    const { exiting, layout } = useListRowMotion();
    expect(exiting).toEqual({ ms: 120, curve: [...easing.exit], when: 'never' });
    expect(layout).toBeUndefined();
  });

  // Round 7b: the line is layout-neutral, so it fades as plain opacity with the move.
  it("fades the new first row's hairline with the move, at base; it snaps under reduced motion", () => {
    motion.reduced = false;
    expect(useGroupLineFade()).toEqual({ ms: 220, curve: [...easing.standard], when: 'never' });
    motion.reduced = true;
    expect(useGroupLineFade()).toBeUndefined();
  });
});
