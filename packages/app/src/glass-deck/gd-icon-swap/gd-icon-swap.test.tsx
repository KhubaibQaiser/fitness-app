// @vitest-environment jsdom
import { act, type ReactNode, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GdIconSwap } from './gd-icon-swap';

const motion = vi.hoisted(() => ({
  reduced: false,
  animate: vi.fn(() => Promise.resolve()),
  frames: {
    arriving: [{ opacity: 0 }, { opacity: 1 }],
    leaving: [{ opacity: 1 }, { opacity: 0 }],
  },
}));
vi.mock('@gymos/ui', () => ({
  GdIcon: () => null,
  GD_ICON_SWAP: { ms: 240, ease: 'out' },
  gdAnimate: motion.animate,
  gdIconSwapFrames: (phase: keyof typeof motion.frames) => motion.frames[phase],
  useReducedMotion: () => motion.reduced,
}));
vi.mock('tamagui', () => ({
  View: ({
    className,
    children,
    ref,
  }: {
    className: string;
    children: ReactNode;
    ref: Ref<HTMLSpanElement>;
  }) => (
    <span className={className} ref={ref}>
      {children}
    </span>
  ),
}));

let host: HTMLElement;
let root: Root;
const show = (value: 'sun' | 'moon') =>
  act(() => root.render(<GdIconSwap icons={['sun', 'moon']} value={value} color="ink" />));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  motion.reduced = false;
  motion.animate.mockClear();
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('the web icon swap', () => {
  it('uses the outgoing and incoming animations only when the active icon changes', () => {
    show('sun');
    expect(motion.animate).not.toHaveBeenCalled();

    show('moon');
    const [sun, moon] = host.querySelectorAll('.gd-icon-swap');
    expect(sun?.classList.contains('gd-icon-swap-hidden')).toBe(true);
    expect(moon?.classList.contains('gd-icon-swap-hidden')).toBe(false);
    expect(motion.animate).toHaveBeenCalledTimes(2);
    expect(motion.animate).toHaveBeenNthCalledWith(
      1,
      sun,
      motion.frames.leaving,
      { dur: 240, ease: 'out' },
      { reduced: false },
    );
    expect(motion.animate).toHaveBeenNthCalledWith(
      2,
      moon,
      motion.frames.arriving,
      { dur: 240, ease: 'out' },
      { reduced: false },
    );
  });

  it('does not animate on a reduced-motion preference change alone', () => {
    show('sun');
    motion.reduced = true;
    show('sun');
    expect(motion.animate).not.toHaveBeenCalled();

    show('moon');
    expect(motion.animate).toHaveBeenCalledTimes(2);
    expect(motion.animate).toHaveBeenNthCalledWith(
      2,
      host.querySelector('.gd-icon-swap:not(.gd-icon-swap-hidden)'),
      motion.frames.arriving,
      { dur: 240, ease: 'out' },
      { reduced: true },
    );
  });
});
