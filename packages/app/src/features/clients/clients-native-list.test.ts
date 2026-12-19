import { describe, expect, it, vi } from 'vitest';
import { clientsLayout, clientsListTop } from './clients-layout';
import {
  clientsNativeHead,
  clientsNativeItem,
  clientsNativeKey,
  clientsNativeNoteBox,
  clientsNativeShows,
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

  it('shows the full-screen note on a failed first load or a first run, before anything else (design.md 6, states 6, 7)', () => {
    const base = { failed: false, firstRun: false, loading: false, count: 151, loadingRows: 9 };
    expect(clientsNativeShows({ ...base, failed: true, loading: true })).toEqual({
      shows: 'note',
      rows: 0,
    });
    expect(clientsNativeShows({ ...base, firstRun: true, count: 0 })).toEqual({
      shows: 'note',
      rows: 0,
    });
  });

  it('shows the roster’s own waiting rows while loading, the note under the plate with nobody, else the rows (states 1, 8 to 10)', () => {
    const base = { failed: false, firstRun: false, loading: false, count: 151, loadingRows: 9 };
    expect(clientsNativeShows({ ...base, loading: true, count: 0 })).toEqual({
      shows: 'loading',
      rows: 9,
    });
    expect(clientsNativeShows({ ...base, count: 0 })).toEqual({ shows: 'chipNote', rows: 0 });
    expect(clientsNativeShows(base)).toEqual({ shows: 'rows', rows: 151 });
  });

  it('centres the full-screen note where the web draws it, from under the title row so "New client" stays tappable', () => {
    // Web: the whole screen less `noteBottom` (34 + 72); its middle is (874 - 106) / 2 = 384.
    const box = clientsNativeNoteBox(l, false, 106);
    expect(box).toEqual({ top: 74 + 52, paddingBottom: 106 + 74 + 52 });
    expect((box.top + 874 - box.paddingBottom) / 2).toBe(384);
    // A first run hides "New client": the title row falls to 48 (5.1).
    expect(clientsNativeNoteBox(l, true, 106).top).toBe(74 + 48);
  });
});
