import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';

/** `#rrggbb` at an alpha written as the palette writes it (`.6`), as `rgba(r,g,b,a)`. */
const hexAt = (hex: string, alpha: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
};

describe('field placeholder colour (owner ruling)', () => {
  it.each([
    ['light', '.88'],
    ['dark', '.6'],
  ] as const)(
    '%s placeholder is ink-2 at %s, fainter than the label (O613, O620, O632)',
    (mode, alpha) => {
      const c = GLASS_DECK_COLORS[mode];
      expect(c.placeholder).toBe(hexAt(c.ink2, alpha));
      expect(c.placeholder).not.toBe(c.ink2);
    },
  );
});
