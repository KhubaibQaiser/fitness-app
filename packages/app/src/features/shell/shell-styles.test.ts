import { describe, expect, it, vi } from 'vitest';
import { TOP_BAR_PHONE_PX, TOP_BAR_WIDE_PX, topBarPx } from './shell-styles';

// The styles read only the pure Glass Deck modules and the breakpoints of @gymos/ui; its index loads React Native.
vi.mock('@gymos/ui', async () => ({
  ...(await import('../../../../ui/src/breakpoints')),
  ...(await import('../../../../ui/src/glass-deck/gd-side-css')),
  ...(await import('../../../../ui/src/glass-deck/type-roles')),
}));

describe('the top bar height by width', () => {
  it('is the phone height below 744 px and the wide height from 744 px (the bar changes at the tablet edge)', () => {
    expect(topBarPx(743)).toBe(TOP_BAR_PHONE_PX);
    expect(topBarPx(744)).toBe(TOP_BAR_WIDE_PX);
    expect(topBarPx(1440)).toBe(TOP_BAR_WIDE_PX);
    expect(topBarPx(390)).toBe(TOP_BAR_PHONE_PX);
  });
});
