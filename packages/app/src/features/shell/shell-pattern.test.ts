import { describe, expect, it } from 'vitest';
import { createShellPatternStore } from './shell-pattern';

describe('the shell pattern store (ADR-0028 W4-shell)', () => {
  it('settles ready on the first set and keeps the same promise', async () => {
    const store = createShellPatternStore();
    const ready = store.ready;
    let settled = false;
    void ready.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    store.set('/clients');
    await ready;
    expect(settled).toBe(true);
    expect(store.ready).toBe(ready);
    expect(store.get()).toBe('/clients');
  });

  it('ignores a repeat set of the same pattern and stops notifying after unsubscribe', () => {
    const store = createShellPatternStore();
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.set('/x');
    store.set('/x');
    expect(calls).toBe(1);
    store.set('/y');
    expect(calls).toBe(2);
    off();
    store.set('/z');
    expect(calls).toBe(2);
    expect(store.get()).toBe('/z');
  });
});
