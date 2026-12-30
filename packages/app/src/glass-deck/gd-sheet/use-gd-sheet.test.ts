import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as spec from '../../../../ui/src/glass-deck/gd-sheet-spec';
import { commit, render, resetRuntime, unmount } from '../fake-react-test-runtime';

const mocks = vi.hoisted(() => ({
  width: { value: 390 },
  reduced: { value: false },
  rtl: { value: false },
}));

vi.mock('react', async () => ({
  ...(await import('../fake-react-test-runtime')).fakeReact,
  useId: () => 'id',
}));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ width: mocks.width.value }) }));
vi.mock('@gymos/ui', () => ({
  ...spec,
  useGdColors: () => ({ scrim: 'scrim-light' }),
  isRtl: () => mocks.rtl.value,
  useReducedMotion: () => mocks.reduced.value,
}));
vi.mock('../gd-text', () => ({ gdText: (role: string) => ({ role }) }));

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => setTimeout(fn, 16));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  mocks.width.value = 390;
  mocks.reduced.value = false;
  mocks.rtl.value = false;
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

const at = async (open: boolean) => {
  const { useGdSheet } = await import('./use-gd-sheet');
  const s = render(() => useGdSheet({ open }));
  commit();
  return s;
};

describe('what the sheet draws from (9.6)', () => {
  it('a phone gets the bottom sheet, 1100 the 300 wide panel, 1440 the 372 wide one', async () => {
    expect((await at(true)).layout).toBe('phone');
    mocks.width.value = 1100;
    expect((await at(true)).layout).toBe('compact');
    mocks.width.value = 1440;
    expect((await at(true)).layout).toBe('desktop');
  });
  it('moving in uses the 400 ms travel; once it closes, the 180 ms one', async () => {
    await at(true);
    vi.advanceTimersByTime(16);
    expect((await at(true)).motion).toMatchObject({ transformMs: 400, moves: true });
    await at(false);
    expect((await at(false)).motion).toMatchObject({ transformMs: 180, opacityMs: 180 });
  });
  it('reduced motion never travels and unmounts after the 120 ms fade', async () => {
    mocks.reduced.value = true;
    await at(true);
    vi.advanceTimersByTime(16);
    expect((await at(true)).motion).toMatchObject({ moves: false, opacityMs: 120 });
    await at(false);
    vi.advanceTimersByTime(119);
    expect((await at(false)).mounted).toBe(true);
    vi.advanceTimersByTime(1);
    expect((await at(false)).mounted).toBe(false);
  });
  it('names the dialog from its title and hint and draws the scrim colour', async () => {
    const s = await at(true);
    expect([s.titleId, s.hintId, s.c.scrim]).toEqual(['id-t', 'id-h', 'scrim-light']);
  });
  it('waits below on the phone, and off the edge it sits at on the panel, mirrored right to left', async () => {
    expect((await at(true)).waits).toBe('translateY(56px)');
    mocks.width.value = 1440;
    expect((await at(true)).waits).toBe('translateX(40px)');
    mocks.rtl.value = true;
    expect((await at(true)).waits).toBe('translateX(-40px)');
  });
});

describe('the scrim (9.6)', () => {
  const scrim = async (open: boolean, dimmed: boolean) => {
    const { useGdSheet } = await import('./use-gd-sheet');
    const s = render(() => useGdSheet({ open, dimmed }));
    commit();
    return s.scrimShown;
  };
  it('fades in with the sheet on a page that was clear', async () => {
    expect(await scrim(true, false)).toBe(false);
    vi.advanceTimersByTime(16);
    expect(await scrim(true, false)).toBe(true);
  });
  it('is there from the first frame on a page that was already dimmed, and leaves with the sheet', async () => {
    expect(await scrim(true, true)).toBe(true);
    expect(await scrim(false, true)).toBe(false);
  });
});
