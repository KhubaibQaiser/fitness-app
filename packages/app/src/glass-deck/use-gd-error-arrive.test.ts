import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ animate: vi.fn() }));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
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
  resetRuntime();
  mocks.animate.mockReset();
});

describe('the error line arrival (doc 9.11, 10.8)', () => {
  const setup = async () => {
    const { useGdErrorArrive } = await import('./use-gd-error-arrive');
    return (present: boolean) => {
      const ref = render(() => useGdErrorArrive(present));
      ref.current = new FakeElement() as never;
      commit();
    };
  };

  it('plays when an error appears, with the 4 px drop and the fade', async () => {
    const frame = await setup();
    frame(false);
    expect(mocks.animate).not.toHaveBeenCalled();
    frame(true);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
    expect(mocks.animate.mock.calls[0]?.[1]).toEqual([
      { opacity: 0, transform: 'translateY(-4px)' },
      { opacity: 1, transform: 'none' },
    ]);
  });
  it('does not replay on later renders while the error stays (a keystroke)', async () => {
    const frame = await setup();
    frame(true);
    frame(true);
    frame(true);
    expect(mocks.animate).toHaveBeenCalledTimes(1);
  });
  it('plays again when an error returns after it was withdrawn', async () => {
    const frame = await setup();
    frame(true);
    frame(false);
    frame(true);
    expect(mocks.animate).toHaveBeenCalledTimes(2);
  });
});

describe('the forwarded ref', () => {
  it('is re-attached when the forwarded ref changes, and the old one is cleared', async () => {
    const { useGdForwardedRef } = await import('./use-gd-forwarded-ref');
    const a: { current: unknown } = { current: undefined };
    const b: { current: unknown } = { current: undefined };
    const frame = (forwarded: { current: unknown }) => {
      const inner = render(() => useGdForwardedRef(forwarded as never, 'x'));
      inner.current = { input: true };
      commit();
    };
    frame(a);
    expect(a.current).toEqual({ input: true });
    frame(b);
    expect(a.current).toBeNull();
    expect(b.current).toEqual({ input: true });
  });
});
