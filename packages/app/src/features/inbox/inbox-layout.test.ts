import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GD_STATUS_BAR_GAP: 24,
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
}));

const { inboxLayout } = await import('./inbox-layout');

describe('inboxLayout content start', () => {
  it('starts at 248 by default and at the start it is given beside the compact sidebar', () => {
    expect(inboxLayout(1440, 0, 0).start).toBe(248);
    const compact = inboxLayout(1440, 0, 0, 96);
    expect(compact.start).toBe(96);
    expect(compact.width).toBeLessThanOrEqual(1440 - 96 - 16);
  });
});
