import type * as React from 'react';
import type { LayoutAnimationsValues } from 'react-native-reanimated';
import { describe, expect, it, vi } from 'vitest';
import { ListRowMotion } from './list-row-motion';
import { easing } from './tokens';
import type { useListRowExit } from './use-list-row-exit';
import { useGroupLineFade, useListRowMotion } from './use-list-row-motion.native';

const motion = vi.hoisted(() => ({ reduced: false }));

vi.mock('./use-reduced-motion', () => ({ useReducedMotion: () => motion.reduced }));
// The exit timer needs a render; apps/web's kit-f5e test runs it for real with fake timers.
const exitTimer = vi.hoisted(() => vi.fn<typeof useListRowExit>());
vi.mock('./use-list-row-exit', () => ({ useListRowExit: exitTimer }));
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
    const transition: React.ReactElement = ListRowMotion({ children: 'row' });
    return transition.props;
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
    const transition: React.ReactElement = ListRowMotion({
      children: 'row',
      leaving: true,
      onExited,
    });
    return transition.props;
  };

  it('keeps a leaving row mounted, fading in place, with no exit of its own', () => {
    expect(leavingRow(false, vi.fn())).toMatchObject({
      exit: 'none',
      update: 'gymos-row-move',
      children: { props: { className: 'gymos-row-leaving', children: 'row' } },
    });
  });

  // Round 7c: a timer at the exit leg's length, as on native, never the fade's end event (motion.md §1).
  it("times the caller's onExited by the exit leg: 140 ms, or 120 ms under reduced motion", () => {
    const onExited = vi.fn();
    exitTimer.mockClear();
    leavingRow(false, onExited);
    leavingRow(true, onExited);
    expect(exitTimer.mock.calls).toEqual([
      [true, 140, onExited],
      [true, 120, onExited],
    ]);
  });

  it('under reduced motion: the leaving fade, then no transition at all (a snap)', () => {
    expect(leavingRow(true, vi.fn())).toMatchObject({
      exit: 'none',
      update: 'none',
      children: { props: { className: 'gymos-row-leaving' } },
    });
  });
});

describe('useListRowMotion on native (F5e)', () => {
  // A row that was 60 px lower and moves up into the gap.
  const values: LayoutAnimationsValues = {
    currentOriginX: 16,
    currentOriginY: 100,
    currentWidth: 320,
    currentHeight: 60,
    currentBorderRadius: 0,
    currentGlobalOriginX: 16,
    currentGlobalOriginY: 100,
    targetOriginX: 16,
    targetOriginY: 40,
    targetWidth: 320,
    targetHeight: 60,
    targetBorderRadius: 0,
    targetGlobalOriginX: 16,
    targetGlobalOriginY: 40,
    windowWidth: 352,
    windowHeight: 640,
  };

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
