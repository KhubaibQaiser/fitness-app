import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDismissTimer, TOAST_MS } from './dismiss-timer';

describe('toast dismiss timer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('dismisses after its time', () => {
    const done = vi.fn();
    createDismissTimer(TOAST_MS, done);
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('holds while hovered or focused and resumes with the time that was left', () => {
    const done = vi.fn();
    const timer = createDismissTimer(4000, done);
    vi.advanceTimersByTime(3000);
    timer.pause();
    vi.advanceTimersByTime(60_000);
    expect(done).not.toHaveBeenCalled();
    timer.resume();
    vi.advanceTimersByTime(999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('ignores a second pause or resume', () => {
    const done = vi.fn();
    const timer = createDismissTimer(4000, done);
    timer.resume();
    vi.advanceTimersByTime(2000);
    timer.pause();
    timer.pause();
    timer.resume();
    vi.advanceTimersByTime(2000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('never fires once cancelled', () => {
    const done = vi.fn();
    createDismissTimer(4000, done).cancel();
    vi.advanceTimersByTime(10_000);
    expect(done).not.toHaveBeenCalled();
  });
});
