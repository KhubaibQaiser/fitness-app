import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Read = () => Promise<boolean>;

type NativeState = {
  reads: Record<string, Read>;
  listeners: Record<string, ((value: boolean) => void)[]>;
};

const native = vi.hoisted((): NativeState => ({ reads: {}, listeners: {} }));

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    isReduceTransparencyEnabled: () => native.reads.reduceTransparency?.(),
    isDarkerSystemColorsEnabled: () => native.reads.darkerColors?.(),
    isHighTextContrastEnabled: () => native.reads.highTextContrast?.(),
    addEventListener: (event: string, listener: (value: boolean) => void) => {
      (native.listeners[event] ??= []).push(listener);
      return { remove: () => undefined };
    },
  },
}));

const off: Read = () => Promise.resolve(false);

const load = async () => (await import('./reduce-transparency.native')).glassSystemStore;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const fire = (event: string, value: boolean) => native.listeners[event]?.forEach((l) => l(value));

describe('glass accessibility signals on native (F3 requirement 5)', () => {
  beforeEach(() => {
    vi.resetModules();
    native.reads = { reduceTransparency: off, darkerColors: off, highTextContrast: off };
    native.listeners = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps one live listener per setting: Reduce Transparency, darker colours, high text contrast', async () => {
    await load();
    expect(Object.keys(native.listeners).sort()).toEqual([
      'darkerSystemColorsChanged',
      'highTextContrastChanged',
      'reduceTransparencyChanged',
    ]);
    for (const listeners of Object.values(native.listeners)) expect(listeners).toHaveLength(1);
  });

  it('reads Reduce Transparency at start and follows it while the app runs', async () => {
    native.reads.reduceTransparency = () => Promise.resolve(true);
    const store = await load();
    await settle();
    expect(store.getSnapshot().reduceTransparency).toBe(true);

    const notify = vi.fn();
    store.subscribe(notify);
    fire('reduceTransparencyChanged', false);
    expect(store.getSnapshot().reduceTransparency).toBe(false);
    expect(notify).toHaveBeenCalledTimes(1);

    fire('reduceTransparencyChanged', false);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['darkerColors', 'darkerSystemColorsChanged'],
    ['highTextContrast', 'highTextContrastChanged'],
  ] as const)('follows %s live', async (key, event) => {
    const store = await load();
    await settle();
    expect(store.getSnapshot()[key]).toBe(false);
    fire(event, true);
    expect(store.getSnapshot()[key]).toBe(true);
  });

  it('shows solid bars and reports the cause when a setting cannot be read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    native.reads.reduceTransparency = () => Promise.reject(new Error('no native module'));
    const store = await load();
    await settle();
    expect(store.getSnapshot().reduceTransparency).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
    const reported: unknown = error.mock.calls[0]?.[0];
    if (!(reported instanceof Error)) {
      throw new Error('Expected the failed read to report an Error', { cause: reported });
    }
    expect(reported.message).toContain('reduceTransparency');
    expect(reported.cause).toBeInstanceOf(Error);
  });
});

describe('the "Solid bars" preference', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('is off by default, persists through platform storage and tells subscribers', async () => {
    const { solidBarsStore, setSolidBars, SOLID_BARS_KEY } =
      await import('./reduce-transparency-store');
    const { storage } = await import('./storage');
    expect(solidBarsStore.getSnapshot()).toBe(false);

    const notify = vi.fn();
    const unsubscribe = solidBarsStore.subscribe(notify);
    setSolidBars(true);
    expect(storage.getItem(SOLID_BARS_KEY)).toBe('1');
    expect(solidBarsStore.getSnapshot()).toBe(true);
    expect(notify).toHaveBeenCalledTimes(1);

    unsubscribe();
    setSolidBars(false);
    expect(solidBarsStore.getSnapshot()).toBe(false);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
