import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../fake-react-test-runtime';

const mocks = vi.hoisted(() => ({ haptic: vi.fn() }));

vi.mock('react', async () => (await import('../fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/platform', () => ({ haptic: mocks.haptic }));
vi.mock('@gymos/ui', async () => await import('../../../../ui/src/glass-deck/gd-scrub-maths'));

// 300 rows of 68 in an 832 high column at 390x844: strip 636, track 584.
const base = {
  layout: 'phone' as const,
  columnHeight: 832,
  safeBottom: 0,
  enabled: true,
  scrollHeight: 20416,
  clientHeight: 832,
};
const MAX = base.scrollHeight - base.clientHeight;

let scrollTo: Mock<(top: number) => void>;
const setup = async () => {
  const { useGdScrubber } = await import('./use-gd-scrubber');
  const show = (scrollTop: number, enabled = true) => {
    const s = render(() =>
      useGdScrubber({
        ...base,
        enabled,
        scrollTop,
        wordAt: (top) => `w${Math.floor(top / 1000)}`,
        onScrollTo: scrollTo,
      }),
    );
    commit();
    return s;
  };
  return show;
};

beforeEach(() => {
  resetRuntime();
  vi.useFakeTimers();
  scrollTo = vi.fn<(top: number) => void>();
  mocks.haptic.mockReset();
});
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

describe('the scrubber (9.19)', () => {
  it('stays hidden until the list scrolls, shows on a scroll and hides 1400 ms after the last one', async () => {
    const show = await setup();
    expect(show(0).shown).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(show(0).shown).toBe(false);
    expect(show(500).shown).toBe(false); // the state is set; the next render reads it
    expect(show(500).shown).toBe(true);
    vi.advanceTimersByTime(1399);
    expect(show(500).shown).toBe(true);
    vi.advanceTimersByTime(1);
    expect(show(500).shown).toBe(false);
  });
  it('a new scroll restarts the 1400 ms', async () => {
    const show = await setup();
    show(0);
    show(500);
    vi.advanceTimersByTime(1000);
    show(900);
    vi.advanceTimersByTime(1000);
    expect(show(900).shown).toBe(true);
  });
  it('a list too short for a scrubber never shows it', async () => {
    const show = await setup();
    show(0, false);
    expect(show(500, false).shown).toBe(false);
    expect(show(500, false).shown).toBe(false);
  });
  it('a press on the thumb follows it from where the list is', async () => {
    const show = await setup();
    const s = show(MAX / 2);
    expect(s.thumbY).toBe(292);
    s.begin(300); // on the thumb: 296 to 340
    expect(scrollTo).not.toHaveBeenCalled();
    show(MAX / 2).move(58.4);
    expect(scrollTo).toHaveBeenLastCalledWith(MAX / 2 + 0.1 * MAX);
  });
  it('a press off the thumb jumps the list there first, then follows from there', async () => {
    const show = await setup();
    const s = show(0);
    s.begin(26 + 292);
    expect(scrollTo).toHaveBeenCalledWith(MAX / 2);
    show(MAX / 2).move(-58.4);
    expect(scrollTo).toHaveBeenLastCalledWith(MAX / 2 - 0.1 * MAX);
  });
  it('shows while dragging and for 1400 ms after the release', async () => {
    const show = await setup();
    show(0).begin(30);
    show(0); // the render the press causes
    vi.advanceTimersByTime(10000);
    const held = show(0);
    expect(held.dragging).toBe(true);
    expect(held.shown).toBe(true);
    held.end();
    expect(show(0).dragging).toBe(false);
    vi.advanceTimersByTime(1400);
    expect(show(0).shown).toBe(false);
  });
  it('a move with no press does nothing', async () => {
    const show = await setup();
    show(0).move(100);
    expect(scrollTo).not.toHaveBeenCalled();
  });
  it('ticks once each time the bubble word changes during a drag, and not outside one', async () => {
    const show = await setup();
    show(500); // w0
    show(1500); // w1 while not dragging
    expect(mocks.haptic).not.toHaveBeenCalled();
    show(1500).begin(30);
    show(1500); // dragging, word unchanged
    expect(mocks.haptic).not.toHaveBeenCalled();
    show(2500);
    show(2600); // w2, then w2 again
    expect(mocks.haptic).toHaveBeenCalledTimes(1);
    expect(mocks.haptic).toHaveBeenCalledWith('step');
  });
  it('the strip is the column less its insets', async () => {
    const show = await setup();
    expect(show(0).strip).toEqual({ top: 104, height: 636 });
  });
  it('asks for no word while disabled: an empty list has no row to name', async () => {
    const { useGdScrubber } = await import('./use-gd-scrubber');
    const wordAt = vi.fn(() => {
      throw new Error('no rows');
    });
    const s = render(() =>
      useGdScrubber({ ...base, enabled: false, scrollTop: 0, wordAt, onScrollTo: scrollTo }),
    );
    commit();
    expect(wordAt).not.toHaveBeenCalled();
    expect(s.word).toBe('');
  });
  it('a drag in progress ends when the scrubber is disabled, so it comes back at rest', async () => {
    const show = await setup();
    show(0).begin(30);
    expect(show(0).dragging).toBe(true);
    show(0, false);
    expect(show(0, false).dragging).toBe(false);
    show(0.5, true);
    const back = show(0.5, true);
    expect(back.dragging).toBe(false);
    back.move(100);
    expect(scrollTo).not.toHaveBeenCalled(); // the press is gone: a move does nothing
  });
  it("takes a strip of the screen's own (a list in its own box) in place of the column's", async () => {
    const { useGdScrubber } = await import('./use-gd-scrubber');
    // Desktop Clients at 1440x1000: the tray's box is 744 tall, the strip 712, the track 660.
    const boxed = { ...base, layout: 'desktop' as const, clientHeight: 744, scrollHeight: 16852 };
    const s = render(() =>
      useGdScrubber({
        ...boxed,
        strip: { top: 224, height: 712 },
        scrollTop: 16852 - 744,
        wordAt: () => 'w',
        onScrollTo: scrollTo,
      }),
    );
    commit();
    expect(s.strip).toEqual({ top: 224, height: 712 });
    expect(s.thumbY).toBe(660);
    // A drag of half the track moves the list half its range.
    s.begin(660 + 10);
    s.move(-330);
    expect(scrollTo).toHaveBeenLastCalledWith((16852 - 744) / 2);
  });
});
