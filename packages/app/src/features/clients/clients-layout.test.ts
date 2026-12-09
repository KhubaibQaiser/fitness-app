import { describe, expect, it, vi } from 'vitest';
import { clientsLayout } from './clients-layout';

// The real breakpoints (shared design.md 2), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
}));

describe('clientsLayout (design.md 3.1 to 3.5)', () => {
  it('phone 390x844: column 16, 12, 358 x 832; title row 52; 96 under the list', () => {
    const l = clientsLayout(390, 844, 0, 0);
    expect(l).toMatchObject({ bp: 'phone', list: 'phone', top: 12, start: 16, width: 358 });
    expect(l.height).toBe(832);
    expect(l.titleHeight).toBe(52);
    expect(l.padBottom).toBe(96);
    expect(l.loadingRows).toBe(9);
  });
  it('phone: the safe areas move the column down and lift the list off the dock', () => {
    const l = clientsLayout(390, 844, 47, 34);
    expect(l.top).toBe(59);
    expect(l.padBottom).toBe(130);
  });
  it('768 to 1023: the phone layout, centred at 520 wide', () => {
    expect(clientsLayout(800, 900, 0, 0)).toMatchObject({ list: 'phone', start: 156, width: 488 });
  });
  it('desktop 1440x1000: column 144, 24, 356 x 976; title row 64; 24 under the list', () => {
    const l = clientsLayout(1440, 1000, 0, 0);
    expect(l).toMatchObject({ bp: 'desktop', list: 'desktop', top: 24, start: 144, width: 356 });
    expect(l.height).toBe(976);
    expect(l.titleHeight).toBe(64);
    expect(l.padBottom).toBe(24);
    expect(l.loadingRows).toBe(12);
  });
  it('compact 1100x760: column 128, 24, 304 x 736', () => {
    expect(clientsLayout(1100, 760, 0, 0)).toMatchObject({
      bp: 'compact',
      list: 'desktop',
      start: 128,
      width: 304,
      height: 736,
    });
  });
});
