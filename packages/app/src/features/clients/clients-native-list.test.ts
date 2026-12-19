import { describe, expect, it, vi } from 'vitest';
import { clientsLayout, clientsListTop } from './clients-layout';
import {
  clientsNativeHead,
  clientsNativeItem,
  clientsNativeKey,
  clientsPlateShift,
} from './clients-native-list';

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

  it('the plate rides with the title row, pins once the title row has gone, and follows a pull down', () => {
    expect(clientsPlateShift(0, 52)).toBe(-0);
    expect(clientsPlateShift(30, 52)).toBe(-30);
    expect(clientsPlateShift(52, 52)).toBe(-52);
    expect(clientsPlateShift(900, 52)).toBe(-52);
    expect(clientsPlateShift(-40, 52)).toBe(40);
  });

  it('keys a client by id and a waiting place by its index', () => {
    expect(clientsNativeKey(3, { id: 'c9' })).toBe('c9');
    expect(clientsNativeKey(3, null)).toBe('waiting-3');
  });
});
