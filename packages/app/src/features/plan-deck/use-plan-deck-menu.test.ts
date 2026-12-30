import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({ GD_MS: {}, GD_BEZIER: {}, useReducedMotion: () => false }));
vi.mock('../../glass-deck/gd-sheet/use-gd-sheet-focus', () => ({ useGdSheetFocus: vi.fn() }));
vi.mock('../../glass-deck/gd-sheet/use-gd-sheet-inert', () => ({ useGdSheetInert: vi.fn() }));
vi.mock('../../glass-deck/gd-sheet/use-gd-sheet-presence', () => ({ useGdSheetPresence: vi.fn() }));
vi.mock('../../glass-deck/use-gd-sidebar', () => ({ useGdSidebar: vi.fn() }));

const { nextMenuRow } = await import('./use-plan-deck-menu');

describe('the menu keys (shared 9.25)', () => {
  it('Down and Up move one row and wrap', () => {
    expect(nextMenuRow(0, 3, 'ArrowDown')).toBe(1);
    expect(nextMenuRow(2, 3, 'ArrowDown')).toBe(0);
    expect(nextMenuRow(0, 3, 'ArrowUp')).toBe(2);
  });
  it('from outside the rows, Down starts at the first and Up at the last', () => {
    expect(nextMenuRow(-1, 3, 'ArrowDown')).toBe(0);
    expect(nextMenuRow(-1, 3, 'ArrowUp')).toBe(2);
  });
  it('Home and End jump; any other key is left alone', () => {
    expect(nextMenuRow(1, 3, 'Home')).toBe(0);
    expect(nextMenuRow(1, 3, 'End')).toBe(2);
    expect(nextMenuRow(1, 3, 'a')).toBeNull();
  });
});
