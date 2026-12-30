// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useTokenMotion } from './use-token-motion';

const handoff = vi.hoisted(() => ({ active: false, clock: vi.fn() }));
vi.mock('../handoff/handoff-store', () => ({
  handoffStore: { under: () => handoff.active },
}));
vi.mock('../handoff/handoff-motion', () => ({ handoffOnClock: handoff.clock }));
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'linear',
  GD_BEZIER: { out: [0, 0, 1, 1] },
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'linear',
}));

it('keeps token refs stable and uses the measured origin and handoff clock', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  handoff.active = false;
  handoff.clock.mockClear();
  const root = createRoot(document.createElement('section'));
  const host = document.createElement('section');
  const token = document.createElement('button');
  const animation = { currentTime: 0 };
  const animate = vi.fn(() => animation);
  let left = 16;
  token.getBoundingClientRect = () => new DOMRect(left, 12, 44, 44);
  Object.defineProperty(token, 'animate', { value: animate });
  host.append(token);

  let register: ReturnType<typeof useTokenMotion> | undefined;
  const Motion = ({ entrance, filter }: { entrance: number; filter: string }) => {
    register = useTokenMotion(entrance, filter, ['first'], false);
    return null;
  };
  const draw = (entrance: number, filter = 'all') => {
    act(() => root.render(createElement(Motion, { entrance, filter })));
  };
  const bind = () => {
    if (register === undefined) throw new Error('Motion is not mounted');
    return register('first');
  };

  try {
    draw(0);
    const first = bind();
    first(token);
    draw(0);
    expect(bind()).toBe(first);
    expect(animate).not.toHaveBeenCalled();

    handoff.active = true;
    draw(1);
    expect(animate).toHaveBeenCalledWith(expect.any(Array), {
      duration: 492,
      easing: 'linear',
      delay: 160,
      fill: 'backwards',
    });
    expect(handoff.clock).toHaveBeenCalledExactlyOnceWith(animation);

    handoff.active = false;
    left = 72;
    draw(1, 'due');
    expect(animate).toHaveBeenLastCalledWith(
      [{ transform: 'translate(-56px,0px)' }, { transform: 'none' }],
      { duration: 492, easing: 'linear' },
    );

    animate.mockClear();
    first(null);
    draw(2);
    expect(animate).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
