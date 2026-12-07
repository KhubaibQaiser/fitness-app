import { describe, expect, it } from 'vitest';
import { skyWebCss } from './sky-web-css';

describe('the web sky under reduced motion (doc section 3, 10.6)', () => {
  it('stops the drift with a rule at least as specific as the one that starts it', () => {
    const css = skyWebCss();
    const starts = /(\.gd-pool\[data-pool="sun"\])\{animation:gd-drift-a/.exec(css)?.[1];
    const stops = /prefers-reduced-motion:reduce\)\{([^{]+)\{animation:none;\}/.exec(css)?.[1];
    expect(starts).toBe('.gd-pool[data-pool="sun"]');
    // A class and an attribute, as the starting rule has: a bare `.gd-pool` loses to it and the pools keep drifting.
    expect(stops).toBe('.gd-pool[data-pool]');
  });
});
