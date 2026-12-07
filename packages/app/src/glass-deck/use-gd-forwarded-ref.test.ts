import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

const rt = vi.hoisted(() => ({ leaving: false }));
vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('./gd-leaving-context', () => ({ useGdLeaving: () => rt.leaving }));

beforeEach(() => {
  resetRuntime();
  rt.leaving = false;
});

const setup = async () => {
  const { useGdForwardedRef } = await import('./use-gd-forwarded-ref');
  return (forwarded: { current: unknown }) => {
    const inner = render(() => useGdForwardedRef(forwarded as never, 'x'));
    inner.current = { input: true };
    commit();
  };
};

describe('the forwarded ref inside a leaving copy (native exchange, doc 9.10)', () => {
  it('the live tree forwards the element to the screen', async () => {
    const frame = await setup();
    const screen = { current: undefined as unknown };
    frame(screen);
    expect(screen.current).toEqual({ input: true });
  });
  it('the leaving copy forwards nothing: it neither overwrites nor nulls the screen ref', async () => {
    const frame = await setup();
    const screen = { current: 'live' as unknown };
    rt.leaving = true;
    frame(screen);
    expect(screen.current).toBe('live');
  });
});
