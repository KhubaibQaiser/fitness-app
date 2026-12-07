import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getSkyHour, refreshSkyHour, resetSkyHour, subscribeSkyHour } from './sky-hour-store';

const at = (h: number, m = 0) => vi.setSystemTime(new Date(2026, 11, 7, h, m));

describe('sky hour store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSkyHour();
  });
  afterEach(() => vi.useRealTimers());

  it('reads the clock once and holds it with no refresh', () => {
    at(9);
    expect(getSkyHour()).toBe(9);
    at(18);
    expect(getSkyHour()).toBe(9);
  });

  it('gives the new hour after a refresh and tells listeners once', () => {
    at(9);
    getSkyHour();
    const listener = vi.fn();
    const off = subscribeSkyHour(listener);
    at(18, 30);
    refreshSkyHour();
    expect(getSkyHour()).toBe(18.5);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });

  it('tells nobody when the hour has not changed', () => {
    at(9);
    getSkyHour();
    const listener = vi.fn();
    const off = subscribeSkyHour(listener);
    refreshSkyHour();
    expect(listener).not.toHaveBeenCalled();
    off();
  });

  it('clamps as before', () => {
    at(2);
    expect(getSkyHour()).toBe(5);
  });
});
