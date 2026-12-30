import { describe, expect, it, vi } from 'vitest';
import { gdSheetPhoneBox } from '../../../../ui/src/glass-deck/gd-sheet-spec';

const mocks = vi.hoisted(() => ({ safe: { top: 47, bottom: 34 }, height: 844 }));
vi.mock('react-native', () => ({ useWindowDimensions: () => ({ height: mocks.height }) }));
vi.mock('@gymos/platform', () => ({ useSafeAreaInsets: () => mocks.safe }));
vi.mock('@gymos/ui', () => ({ gdSheetPhoneBox }));

describe('the native sheet clears the safe areas (9.6)', () => {
  it('sits 8 above the bottom inset and is no taller than the window less the top inset less 32', async () => {
    const { useGdSheetBox } = await import('./use-gd-sheet-box.native');
    expect(useGdSheetBox()).toEqual({ bottom: 42, maxHeight: 765 });
  });
});
