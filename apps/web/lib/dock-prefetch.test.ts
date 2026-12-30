import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DOCK_ROUTES, prefetchDock } from './dock-prefetch';

describe('prefetchDock', () => {
  it('prefetches the same five routes the dock draws', () => {
    // Read as text: importing the module would pull the UI kit's React Native sources into this node test.
    const source = readFileSync(
      new URL('../../../packages/app/src/glass-deck/gd-dock/gd-dock-items.ts', import.meta.url),
      'utf8',
    );
    const block = source.slice(source.indexOf('GD_DOCK_ITEMS = ['), source.indexOf('] as const'));
    const ids = [...block.matchAll(/id: '([^']+)'/g)].map((m) => m[1]);
    expect([...DOCK_ROUTES]).toEqual(ids);
  });

  it('prefetches each route once, then again only when Next invalidates it, until stopped', () => {
    const calls: { href: string; onInvalidate: () => void }[] = [];
    const router = {
      prefetch: vi.fn((href: string, o: { onInvalidate: () => void }) =>
        calls.push({ href, ...o }),
      ),
    };
    const stop = prefetchDock(router);
    expect(router.prefetch).toHaveBeenCalledTimes(5);

    calls[1]?.onInvalidate();
    expect(router.prefetch).toHaveBeenCalledTimes(6);
    expect(calls[5]?.href).toBe('/clients');

    stop();
    calls[2]?.onInvalidate();
    expect(router.prefetch).toHaveBeenCalledTimes(6);
  });
});
