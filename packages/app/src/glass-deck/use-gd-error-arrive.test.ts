import { beforeEach, describe, expect, it, vi } from 'vitest';

// React and the ui package stood in for: the hook is read as the effect it registers and the animation it starts.
const mocks = vi.hoisted(() => ({
  effects: [] as { run: () => void; deps: unknown[] }[],
  element: { current: null },
  animate: vi.fn(),
}));

vi.mock('react', () => ({
  useRef: () => mocks.element,
  useEffect: (run: () => void, deps: unknown[]) => mocks.effects.push({ run, deps }),
  useImperativeHandle: (_ref: unknown, _make: unknown, deps: unknown[]) =>
    mocks.effects.push({ run: () => undefined, deps }),
}));
vi.mock('@gymos/ui', () => ({
  cssBezier: () => 'bezier',
  GD_FORM: { field: { error: { arriveFromY: -4, arriveMs: 240, arriveBezier: [0, 0, 1, 1] } } },
  gdAnimate: mocks.animate,
  useReducedMotion: () => false,
}));

class FakeElement {
  readonly fake = true;
}
vi.stubGlobal('Element', FakeElement);

beforeEach(() => {
  mocks.effects.length = 0;
  mocks.animate.mockReset();
  (mocks.element as { current: unknown }).current = new FakeElement();
});

describe('the error line arrival (doc 9.11, 10.8)', () => {
  it('plays when an error appears: the effect is keyed on its presence', async () => {
    const { useGdErrorArrive } = await import('./use-gd-error-arrive');
    useGdErrorArrive(false);
    useGdErrorArrive(true);
    const [none, shown] = mocks.effects;
    expect(none?.deps).toEqual([false]);
    expect(shown?.deps).toEqual([true]);
    none?.run();
    expect(mocks.animate).not.toHaveBeenCalled();
    shown?.run();
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    expect(mocks.animate.mock.calls[0]?.[1]).toEqual([
      { opacity: 0, transform: 'translateY(-4px)' },
      { opacity: 1, transform: 'none' },
    ]);
  });
  it('does not replay for a line that did not change: the same presence gives the same deps', async () => {
    const { useGdErrorArrive } = await import('./use-gd-error-arrive');
    useGdErrorArrive(true);
    useGdErrorArrive(true);
    expect(mocks.effects[0]?.deps).toEqual(mocks.effects[1]?.deps);
  });
});

describe('the forwarded ref', () => {
  it('is re-attached when the forwarded ref changes', async () => {
    const { useGdForwardedRef } = await import('./use-gd-forwarded-ref');
    const a = () => undefined;
    const b = () => undefined;
    useGdForwardedRef(a, 'x');
    useGdForwardedRef(b, 'x');
    expect(mocks.effects[0]?.deps).toEqual([a, 'x']);
    expect(mocks.effects[1]?.deps).toEqual([b, 'x']);
  });
});
