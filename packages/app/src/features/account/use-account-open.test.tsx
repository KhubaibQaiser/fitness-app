// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAccountFadeIn, useAccountOpen } from './use-account-open';

const motion = vi.hoisted(() => ({
  animate:
    vi.fn<
      (
        element: Element,
        keyframes: Keyframe[],
        timing: { dur: number; ease?: string },
        options: { reduced: boolean },
      ) => void
    >(),
  reduced: false,
}));
vi.mock('@gymos/ui', () => ({
  GD_MS: { move: 240 },
  gdAnimate: motion.animate,
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'linear',
  useReducedMotion: () => motion.reduced,
}));

const Well = ({ shown, turn }: { shown: boolean; turn: number }) => {
  const panel = useAccountOpen<HTMLElement>(shown, turn);
  const title = useAccountFadeIn(shown);
  return (
    <section ref={panel}>
      <span ref={title} />
    </section>
  );
};

let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion.reduced = false;
  motion.animate.mockClear();
  root = createRoot(document.createElement('div'));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const draw = (shown: boolean, turn = 0) => {
  act(() => root.render(<Well shown={shown} turn={turn} />));
};

it('reads the current motion preference on reveal or fold turn without making it a trigger', () => {
  draw(false);
  expect(motion.animate).not.toHaveBeenCalled();

  draw(true);
  expect(motion.animate.mock.calls.map((call) => call[3])).toEqual([
    { reduced: false },
    { reduced: false },
  ]);
  motion.animate.mockClear();

  motion.reduced = true;
  draw(true);
  expect(motion.animate).not.toHaveBeenCalled();

  draw(true, 1);
  expect(motion.animate.mock.calls.map((call) => call[3])).toEqual([{ reduced: true }]);
  motion.animate.mockClear();

  draw(false, 1);
  expect(motion.animate).not.toHaveBeenCalled();
  draw(true, 2);
  expect(motion.animate.mock.calls.map((call) => call[3])).toEqual([
    { reduced: true },
    { reduced: true },
  ]);
});
