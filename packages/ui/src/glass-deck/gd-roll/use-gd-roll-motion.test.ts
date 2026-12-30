import type * as React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const calls = vi.hoisted(() => ({ layout: 0, passive: 0 }));

vi.mock('react', async (load) => ({
  ...(await load<typeof React>()),
  useRef: <T>(current: T) => ({ current }),
  useEffect: () => {
    calls.passive += 1;
  },
  useLayoutEffect: () => {
    calls.layout += 1;
  },
}));
vi.mock('../../motion/use-reduced-motion', () => ({ useReducedMotion: () => false }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  calls.layout = 0;
  calls.passive = 0;
});

describe('useGdRollMotion', () => {
  it('starts the roll before paint in the browser, so old and new never overlap for a frame', async () => {
    vi.stubGlobal('window', {});
    const { useGdRollMotion } = await import('./use-gd-roll-motion');
    useGdRollMotion(1, true, 1);
    expect(calls).toEqual({ layout: 1, passive: 0 });
  });

  it('uses a plain effect on the server, where layout effects warn', async () => {
    const { useGdRollMotion } = await import('./use-gd-roll-motion');
    useGdRollMotion(1, true, 1);
    expect(calls).toEqual({ layout: 0, passive: 1 });
  });
});
