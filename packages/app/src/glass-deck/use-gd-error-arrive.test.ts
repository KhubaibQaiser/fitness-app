// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { View } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGdErrorArrive } from './use-gd-error-arrive';

const mocks = vi.hoisted(() => ({
  animate:
    vi.fn<
      (element: Element, frames: Keyframe[], timing: object, motion: { reduced: boolean }) => void
    >(),
  reduced: false,
}));

vi.mock('react-native', () => ({ View: 'section' }));
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'bezier',
  GD_FORM: { field: { error: { arriveFromY: -4, arriveMs: 240, arriveBezier: [0, 0, 1, 1] } } },
  gdAnimate: mocks.animate,
  useReducedMotion: () => mocks.reduced,
}));

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocks.reduced = false;
  mocks.animate.mockClear();
  host = document.createElement('section');
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

const ErrorLine = ({ present }: { present: boolean }) => {
  const ref = useGdErrorArrive(present);
  return present ? createElement(View, { ref }) : null;
};

const draw = (present: boolean) => {
  act(() => root.render(createElement(ErrorLine, { present })));
};

describe('the error line arrival (doc 9.11, 10.8)', () => {
  it('plays when an error appears, with the 4 px drop and the fade', () => {
    draw(false);
    expect(mocks.animate).not.toHaveBeenCalled();
    draw(true);
    expect(mocks.animate).toHaveBeenCalledExactlyOnceWith(
      host.firstElementChild,
      [
        { opacity: 0, transform: 'translateY(-4px)' },
        { opacity: 1, transform: 'none' },
      ],
      { dur: 240, ease: 'bezier' },
      { reduced: false },
    );
  });

  it('reads the current motion preference on a new error without replaying an existing one', () => {
    draw(true);
    mocks.reduced = true;
    draw(true);
    expect(mocks.animate).toHaveBeenCalledOnce();

    draw(false);
    draw(true);
    expect(mocks.animate).toHaveBeenCalledTimes(2);
    expect(mocks.animate.mock.lastCall?.[3]).toEqual({ reduced: true });
  });
});
