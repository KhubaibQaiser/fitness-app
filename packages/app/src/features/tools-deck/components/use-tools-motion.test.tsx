// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ToolsCalc } from '../use-tools-screen';
import { useToolsMotion } from './use-tools-motion';

vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'ease',
  GD_BEZIER: { scriptOut: [0, 0, 1, 1] },
  GD_MS: { move: 240, reduced: 120 },
  gdSpringEasing: () => 'spring',
}));

const Probe = ({ ready, calc, reduced }: { ready: boolean; calc: ToolsCalc; reduced: boolean }) => {
  const { refs, stuck } = useToolsMotion({
    ready,
    calc,
    desktop: false,
    failed: false,
    reduced,
  });
  return (
    <section ref={refs.scroll} data-probe="scroll" data-stuck={stuck}>
      <section ref={refs.plate} data-probe="plate" />
      <section ref={refs.res} data-probe="results">
        <section ref={refs.hero} />
        <section ref={refs.fold} />
      </section>
      <section ref={refs.inp} data-probe="inputs">
        <section />
        <section />
      </section>
    </section>
  );
};

let host: HTMLDivElement;
let root: Root;
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'animate');
const animate = vi.fn();
const show = (ready: boolean, calc: ToolsCalc = 'tdee', reduced = false) =>
  act(() => root.render(<Probe ready={ready} calc={calc} reduced={reduced} />));

const part = (name: string) => {
  const node = host.querySelector(`[data-probe="${name}"]`);
  if (!(node instanceof HTMLElement)) throw new Error(`Missing Tools ${name}`);
  return node;
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  animate.mockClear();
  Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
  host = document.createElement('div');
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  if (originalAnimate === undefined) Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  else Object.defineProperty(HTMLElement.prototype, 'animate', originalAnimate);
  vi.unstubAllGlobals();
});

describe('Tools Deck layout motion', () => {
  it('enters once when ready, then moves only the changed calculator panes', () => {
    show(false);
    expect(animate).not.toHaveBeenCalled();

    let height = 100;
    vi.spyOn(part('inputs'), 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 50, 100, height),
    );
    vi.spyOn(part('results'), 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, 0, 100, height),
    );
    show(true);
    expect(animate).toHaveBeenCalledTimes(3);
    expect(animate.mock.calls.map((args: unknown[]) => args[1])).toMatchObject([
      { duration: 492, delay: 0 },
      { duration: 492, delay: 40 },
      { duration: 492, delay: 80 },
    ]);

    height = 180;
    show(true, 'bmi');
    expect(animate).toHaveBeenCalledTimes(9);
    expect(animate).toHaveBeenNthCalledWith(
      4,
      [
        { height: '100px', overflow: 'hidden' },
        { height: '180px', overflow: 'hidden' },
      ],
      { duration: 492, easing: 'spring' },
    );
    show(true, 'bmi');
    expect(animate).toHaveBeenCalledTimes(9);

    height = 140;
    show(true, 'macros');
    expect(animate).toHaveBeenCalledTimes(15);
    expect(animate).toHaveBeenNthCalledWith(
      10,
      [
        { height: '180px', overflow: 'hidden' },
        { height: '140px', overflow: 'hidden' },
      ],
      { duration: 492, easing: 'spring' },
    );
  });

  it('uses an opacity-only entrance and skips calculator transitions with reduced motion', () => {
    show(false, 'tdee', true);
    expect(animate).not.toHaveBeenCalled();

    show(true, 'tdee', true);
    const fade = [[{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' }];
    expect(animate.mock.calls).toEqual([fade, fade, fade]);

    show(true, 'bmi', true);
    expect(animate).toHaveBeenCalledTimes(3);
  });

  it('updates the pinned result from scroll and removes the listener on unmount', () => {
    show(true);
    const scroll = part('scroll');
    const plate = part('plate');
    const remove = vi.spyOn(scroll, 'removeEventListener');
    vi.spyOn(scroll, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 300));
    vi.spyOn(plate, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -40, 100, 20));
    expect(scroll.dataset.stuck).toBe('false');

    act(() => {
      scroll.dispatchEvent(new Event('scroll'));
    });
    expect(scroll.dataset.stuck).toBe('true');

    act(() => root.render(null));
    expect(remove).toHaveBeenCalledExactlyOnceWith('scroll', expect.any(Function));
  });
});
