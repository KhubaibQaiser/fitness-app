import { describe, expect, it } from 'vitest';
import { GD_TOOLTIP } from './gd-tooltip-props';

describe('the Glass Deck tooltip spec', () => {
  it('rests before it opens and clears the control', () => {
    expect(GD_TOOLTIP.delayMs).toBeGreaterThanOrEqual(300);
    expect(GD_TOOLTIP.offset).toBeGreaterThan(0);
    expect([GD_TOOLTIP.fontSize, GD_TOOLTIP.lineHeight]).toEqual([13, 16]);
  });
});
