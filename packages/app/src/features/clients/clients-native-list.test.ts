import { describe, expect, it, vi } from 'vitest';
import { clientsLayout, clientsListTop } from './clients-layout';
import {
  clientsNativeHead,
  clientsNativeItem,
  clientsNativeKey,
  clientsNativeStatusVeil,
  clientsNativeTrayFromEnd,
  clientsPlateHold,
} from './clients-native-list';
import { clientsBreakpoint as webBreakpoint } from './clients-platform';
import { clientsBreakpoint } from './clients-platform.native';

// The real numbers (shared design.md 9.16, 9.17), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  GD_LIST: { tray: { padY: 8, padX: 8, gapBelowPlate: 12 } },
  gdPlateHeight: () => 92,
  gdRowHeight: (l: string) => (l === 'phone' ? 68 : 56),
  GD_SHELL: { pad: { top: 24, end: 16, bottom: 24, start: 248 }, headerHeight: 76 },
  gdBreakpoint: (w: number) => (w >= 1280 ? 'desktop' : w >= 1024 ? 'compact' : 'phone'),
}));

// iPhone 17 Pro: 402 x 874, safe area 62 top and 34 bottom.
const l = clientsLayout(402, 874, 62, 34);

describe('native Clients list (design.md 3.1, 4)', () => {
  it('the head holds the title row, room for the plate, the gap and the tray padding; the tray starts under the gap', () => {
    expect(clientsNativeHead(l)).toEqual({ height: 52 + 92 + 12 + 8, trayTop: 52 + 92 + 12 });
  });

  it('the tray, drawn from the list’s foot behind the rows, starts where the head’s gap ends', () => {
    const footTop = clientsNativeItem(l, 151).offset;
    expect(footTop + clientsNativeTrayFromEnd(l, 151)).toBe(74 + clientsNativeHead(l).trayTop);
  });

  it('rows sit where the web column draws them: from the column top, then the shared list top, 68 apart', () => {
    expect(clientsNativeItem(l, 0)).toEqual({
      length: 68,
      offset: 74 + clientsListTop(l),
      index: 0,
    });
    expect(clientsNativeItem(l, 150)).toEqual({
      length: 68,
      offset: 74 + clientsListTop(l) + 150 * 68,
      index: 150,
    });
  });

  it('the plate rides in the content with the title row, then is held at the column top; a pull down takes it along', () => {
    expect(clientsPlateHold(0, 52)).toBe(0);
    expect(clientsPlateHold(30, 52)).toBe(0);
    expect(clientsPlateHold(52, 52)).toBe(0);
    expect(clientsPlateHold(900, 52)).toBe(848);
    expect(clientsPlateHold(-40, 52)).toBe(0);
  });

  it('keys a client by id and a waiting place by its index', () => {
    expect(clientsNativeKey(3, { id: 'c9' })).toBe('c9');
    expect(clientsNativeKey(3, null)).toBe('waiting-3');
  });

  it('a 13" iPad in portrait (1032 wide) still gets the phone column on native, the web the compact one (O409 Q2)', () => {
    const ipad = clientsLayout(1032, 1376, 24, 20, undefined, clientsBreakpoint(1032));
    expect(ipad.list).toBe('phone');
    expect(ipad.width).toBe(520 - 32);
    expect(clientsLayout(1032, 1376, 24, 20, undefined, webBreakpoint(1032)).list).toBe('desktop');
  });

  it('the status bar veil is solid over the safe area and clear 12 pt below it, where the pinned plate starts (O409 Q7)', () => {
    // Safe area 62: the column (and the pinned plate) starts at 74.
    expect(clientsNativeStatusVeil(l)).toEqual({ height: 74, solidTo: 62 / 74 });
  });
});
