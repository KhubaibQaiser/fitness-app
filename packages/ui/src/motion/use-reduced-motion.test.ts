import { beforeEach, describe, expect, it, vi } from 'vitest';

const native = vi.hoisted(() => ({
  initial: false,
  never: false,
  listeners: [] as ((value: boolean) => void)[],
}));

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceMotionEnabled: () =>
      native.never ? new Promise<boolean>(() => undefined) : Promise.resolve(native.initial),
    addEventListener: (_event: string, listener: (value: boolean) => void) => {
      native.listeners.push(listener);
      return { remove: () => undefined };
    },
  },
}));

const load = async () => (await import('./use-reduced-motion')).reducedMotionStore;

describe('reduced-motion store', () => {
  beforeEach(() => {
    vi.resetModules();
    native.initial = false;
    native.never = false;
    native.listeners = [];
  });

  it('reads the setting once and keeps a single live listener', async () => {
    native.initial = true;
    const store = await load();
    store.subscribe(() => undefined);
    store.subscribe(() => undefined);
    await Promise.resolve();
    expect(store.getSnapshot()).toBe(true);
    expect(native.listeners).toHaveLength(1);
  });

  it('follows a change made while the app runs, and tells every subscriber', async () => {
    const store = await load();
    const first = vi.fn();
    const second = vi.fn();
    store.subscribe(first);
    const unsubscribe = store.subscribe(second);
    native.listeners[0]?.(true);
    expect(store.getSnapshot()).toBe(true);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    unsubscribe();
    native.listeners[0]?.(false);
    expect(store.getSnapshot()).toBe(false);
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('does not notify when the value did not change', async () => {
    const store = await load();
    const notify = vi.fn();
    store.subscribe(notify);
    native.listeners[0]?.(false);
    expect(notify).not.toHaveBeenCalled();
  });

  it('on the web knows the setting at once, before the async read answers, so a first-commit entrance is right', async () => {
    native.never = true; // the async read has not answered yet
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    try {
      const store = await load();
      expect(store.getSnapshot()).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
