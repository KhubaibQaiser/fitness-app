import { afterEach, describe, expect, it, vi } from 'vitest';
import { storage } from './storage';

describe('storage when the browser has no room left', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('gives back the choice just made, not the older one it could not replace', () => {
    const kept = new Map([['k', 'old']]);
    let isFull = true;
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (isFull) throw new DOMException('full', 'QuotaExceededError');
        kept.set(key, value);
      },
      removeItem: (key: string) => kept.delete(key),
    });
    storage.setItem('k', 'new');
    expect(storage.getItem('k')).toBe('new');
    isFull = false;
    storage.setItem('k', 'newer');
    kept.set('k', 'from another tab');
    expect(storage.getItem('k')).toBe('from another tab');
    isFull = true;
    storage.setItem('k', 'x');
    storage.removeItem('k');
    expect(storage.getItem('k')).toBeNull();
  });

  it('lists what the browser holds and what it could not take', () => {
    vi.stubGlobal('localStorage', { held: 'x' });
    storage.setItem('unsaved', 'y');
    expect([...storage.keys()].sort()).toEqual(['held', 'unsaved']);
    storage.removeItem('unsaved');
  });
});
