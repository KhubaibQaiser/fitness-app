import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  setSidebarCompact,
  SIDEBAR_COMPACT_KEY,
  sidebarCompactStore,
} from './sidebar-compact-store';
import { storage } from './storage';

describe('the compact sidebar preference', () => {
  beforeEach(() => storage.removeItem(SIDEBAR_COMPACT_KEY));

  it('is off until chosen, and the choice is kept on this device', () => {
    expect(sidebarCompactStore.getSnapshot()).toBe(false);
    setSidebarCompact(true);
    expect(storage.getItem(SIDEBAR_COMPACT_KEY)).toBe('1');
    expect(sidebarCompactStore.getSnapshot()).toBe(true);
    setSidebarCompact(false);
    expect(sidebarCompactStore.getSnapshot()).toBe(false);
  });

  it('tells subscribers, and stops after unsubscribe', () => {
    const notify = vi.fn();
    const off = sidebarCompactStore.subscribe(notify);
    setSidebarCompact(true);
    off();
    setSidebarCompact(false);
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
