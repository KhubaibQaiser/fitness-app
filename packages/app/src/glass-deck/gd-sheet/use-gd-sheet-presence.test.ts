import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../fake-react-test-runtime';

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

const setup = async () => {
  const { useGdSheetPresence } = await import('./use-gd-sheet-presence');
  return (open: boolean, outMs = 180) => {
    const s = render(() => useGdSheetPresence(open, outMs));
    commit();
    return s;
  };
};

describe('the sheet stays mounted while it leaves (9.6)', () => {
  it('closed: not mounted, not shown', async () => {
    const at = await setup();
    expect(at(false)).toEqual({ mounted: false, shown: false });
  });
  it('opening: mounted at once at its waiting place, shown one frame later so it can move in', async () => {
    const at = await setup();
    at(true);
    expect(at(true)).toEqual({ mounted: true, shown: false });
    vi.advanceTimersByTime(16);
    expect(at(true)).toEqual({ mounted: true, shown: true });
  });
  it('closing: leaves at once, and unmounts when the out motion has ended', async () => {
    const at = await setup();
    at(true);
    vi.advanceTimersByTime(16);
    at(true);
    at(false);
    expect(at(false)).toEqual({ mounted: true, shown: false });
    vi.advanceTimersByTime(179);
    expect(at(false).mounted).toBe(true);
    vi.advanceTimersByTime(1);
    expect(at(false)).toEqual({ mounted: false, shown: false });
  });
  it('closing then opening again keeps it mounted, and the next close still takes its full 180 ms', async () => {
    const at = await setup();
    at(true);
    vi.advanceTimersByTime(16);
    at(true);
    at(false);
    at(false);
    vi.advanceTimersByTime(100);
    at(true);
    vi.advanceTimersByTime(500); // the first close's timer would have fired by now if it had not been cleared
    expect(at(true).mounted).toBe(true);
    at(false);
    expect(at(false)).toEqual({ mounted: true, shown: false });
    vi.advanceTimersByTime(179);
    expect(at(false).mounted).toBe(true);
    vi.advanceTimersByTime(1);
    expect(at(false).mounted).toBe(false);
  });
});
