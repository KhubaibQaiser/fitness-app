import { describe, expect, it } from 'vitest';
import { GLASS_DECK_COLORS } from './colors';
import { docSection, docTableRows } from './doc-section';
import {
  GD_LENS_OFF,
  GD_LIST,
  gdDrawnRows,
  gdLensMove,
  gdLensOn,
  gdLensReduce,
  gdListWindow,
  gdRowHeight,
  gdRowOffset,
  gdRowPressLook,
  gdRowStatusLook,
  gdTrayHeight,
} from './gd-list-logic';
import { GD_LENS_OPACITY, GLASS_LENS_FILL, GLASS_TINTS, GLASS_TINTS_BASE } from './tuning';

const doc = docSection('### 9.16');
const cells = (name: string, nth = 0) => {
  const r = docTableRows(doc, name)[nth];
  if (r === undefined) throw new Error(`no ${name} row`);
  return r;
};

describe('numbers match the doc', () => {
  it('tray, row, lens, waiting row', () => {
    expect(cells('Radius')[1]).toBe(String(GD_LIST.tray.radius));
    expect(cells('Height', 1)[1]).toContain(String(gdRowHeight('phone')));
    expect(cells('Height', 1)[2]).toBe(String(gdRowHeight('desktop')));
    expect(doc).toContain('`padding: 8px 0`');
    expect(doc).toContain('`0 16px 0 12px`');
    expect(doc).toContain('gap 12');
    expect(cells('Disc')[1]).toContain(`${GD_LIST.row.disc} round`);
    expect(doc).toContain('`scale(.98)`');
    expect(doc).toContain(`waits ${GD_LIST.touchPressDelayMs} ms`);
    expect(doc).toContain('0 10px 24px -14px lift-sh');
    expect(doc).toContain('`transform` over 390 ms');
    expect(doc).toContain('`opacity` over 240 ms');
    expect(doc).toContain('fades in 120 ms');
    expect(doc).toContain(`for ${GD_LIST.hold.arrowKey} ms after an arrow key`);
    expect(doc).toContain(`for ${GD_LIST.hold.flownBack} ms after the client's page`);
    expect(doc).toContain(`for ${GD_LIST.hold.closeReduced} ms after a close`);
    expect(doc).toContain('58% × 14 and 36% × 12');
    expect(doc).toContain(
      'a name bar 58% wide × 14 tall (3 above and below) and a status bar 36% × 12 (5 above, 3 below)',
    );
    expect(doc).toContain('opacity .3 to 1 over 240 ms');
  });
});

describe('the lens look (owner, 2026-12-10: the selected row reads at a glance)', () => {
  const alpha = (css: string) => Number(/,([\d.]+)\)$/.exec(css)?.[1]);
  it('fills with the approved thumb at .8, whatever the glass tuner says', () => {
    expect(GD_LENS_OPACITY).toBe(0.8);
    expect(GLASS_LENS_FILL).toEqual({
      light: 'rgba(255,255,255,0.6)',
      dark: 'rgba(255,255,255,0.104)',
    });
  });
  it.each(['light', 'dark'] as const)(
    '%s: stronger than the tuned thumb, not past the approved one; `rule` is a stronger ring than `edge`',
    (mode) => {
      const fill = alpha(GLASS_LENS_FILL[mode]);
      expect(fill).toBeGreaterThan(alpha(GLASS_TINTS[mode].thumb));
      expect(fill).toBeLessThanOrEqual(alpha(GLASS_TINTS_BASE[mode].thumb));
      expect(alpha(GLASS_DECK_COLORS[mode].rule)).toBeGreaterThan(
        alpha(GLASS_DECK_COLORS[mode].edge),
      );
    },
  );
});

describe('tray and rows', () => {
  it('height is count x row plus 16, none for no rows', () => {
    expect(gdTrayHeight(3, 'phone')).toBe(3 * 68 + 16);
    expect(gdTrayHeight(3, 'desktop')).toBe(3 * 56 + 16);
    expect(gdTrayHeight(0, 'phone')).toBe(0);
    expect(() => gdTrayHeight(-1, 'phone')).toThrow();
  });
  it('rows sit edge to edge at i x height', () => {
    expect(gdRowOffset(0, 'phone')).toBe(0);
    expect(gdRowOffset(5, 'phone')).toBe(340);
    expect(gdRowOffset(2, 'desktop')).toBe(112);
    expect(() => gdRowOffset(-1, 'phone')).toThrow();
  });
  it('the tray sits 12 below the plate over it, one token for Clients, Inbox and Today (B12)', () => {
    expect(GD_LIST.tray.gapBelowPlate).toBe(12);
  });
});

describe('the lens travel', () => {
  it('springs to a near row, cuts from off and to a row over a viewport away', () => {
    expect(gdLensMove(2, 3, 'phone', 800)).toBe('spring');
    expect(gdLensMove(null, 3, 'phone', 800)).toBe('cut');
    expect(gdLensMove(0, 11, 'phone', 800)).toBe('spring');
    expect(gdLensMove(0, 12, 'phone', 816)).toBe('spring');
    expect(gdLensMove(0, 12, 'phone', 800)).toBe('cut');
  });
});

describe('when the lens is on', () => {
  it('desktop: whenever a row is selected', () => {
    expect(gdLensOn('desktop', GD_LENS_OFF, 0, true)).toBe(true);
    expect(gdLensOn('desktop', GD_LENS_OFF, 0, false)).toBe(false);
  });
  it('phone: while pressed, and let go on release, cancel or scroll', () => {
    const pressed = gdLensReduce(GD_LENS_OFF, { type: 'press' });
    expect(gdLensOn('phone', pressed, 0, false)).toBe(true);
    for (const type of ['release', 'cancel', 'scroll'] as const)
      expect(gdLensOn('phone', gdLensReduce(pressed, { type }), 0, false)).toBe(false);
  });
  it('a timer hold stays through release and scroll, then ends', () => {
    let s = gdLensReduce(GD_LENS_OFF, { type: 'hold', kind: 'arrowKey', now: 1000 });
    expect(gdLensOn('phone', s, 4999, false)).toBe(true);
    expect(gdLensOn('phone', s, 5000, false)).toBe(false);
    s = gdLensReduce(gdLensReduce(s, { type: 'press' }), { type: 'scroll' });
    expect(gdLensOn('phone', s, 2000, false)).toBe(true);
  });
  it('the holds are 4000, 700 and 900 ms', () => {
    const at = (kind: 'arrowKey' | 'flownBack' | 'closeReduced') =>
      gdLensReduce(GD_LENS_OFF, { type: 'hold', kind, now: 0 }).holdUntil;
    expect([at('arrowKey'), at('flownBack'), at('closeReduced')]).toEqual([4000, 700, 900]);
  });
});

describe('the status line', () => {
  it('icons by kind; none for new and on track', () => {
    expect(gdRowStatusLook('flag', false, false).icon).toBe('flag');
    expect(gdRowStatusLook('overdue', false, false).icon).toBe('clock');
    expect(gdRowStatusLook('off', false, false).icon).toBe('se');
    expect(gdRowStatusLook('due', false, false).icon).toBe('clock');
    expect(gdRowStatusLook('new', false, false).icon).toBeNull();
    expect(gdRowStatusLook('ok', false, false).icon).toBeNull();
  });
  it('kind colours, weight 500 for flag, overdue and off', () => {
    expect(gdRowStatusLook('flag', false, false)).toMatchObject({ text: 'flag', bold: true });
    expect(gdRowStatusLook('off', false, true)).toMatchObject({ text: 'over', bold: true });
    expect(gdRowStatusLook('due', false, false)).toMatchObject({
      text: 'ink2',
      bold: false,
      iconColor: 'ink2',
    });
  });
  it('on the lens: words and figure turn to ink; light keeps the kind colour, dark only the icon', () => {
    expect(gdRowStatusLook('ok', true, false)).toMatchObject({ text: 'ink', figure: 'ink' });
    expect(gdRowStatusLook('ok', false, false).figure).toBe('inkSky');
    expect(gdRowStatusLook('flag', true, false).text).toBe('flag');
    expect(gdRowStatusLook('overdue', true, false).text).toBe('over');
    expect(gdRowStatusLook('flag', true, true)).toMatchObject({ text: 'ink', iconColor: 'flag' });
    expect(gdRowStatusLook('overdue', true, true)).toMatchObject({
      text: 'ink',
      iconColor: 'over',
    });
  });
});

describe('the drawn window of a long list (O227)', () => {
  it('draws the rows in view plus six each side, not all 500', () => {
    // Desktop rows are 56 tall: a 560 view at the top shows rows 0 to 9, so 0 to 16 are drawn.
    expect(gdListWindow(500, 'desktop', 0, 560)).toEqual({ start: 0, end: 16 });
  });
  it('follows the scroll, counting the tray padding above the first row', () => {
    // 8 of padding + 100 rows scrolled away: row 100 is the first in view.
    expect(gdListWindow(500, 'desktop', 8 + 100 * 56, 560)).toEqual({ start: 94, end: 116 });
  });
  it('stops at the last row', () => {
    expect(gdListWindow(500, 'desktop', 8 + 495 * 56, 560)).toEqual({ start: 489, end: 500 });
    expect(gdListWindow(3, 'phone', 0, 800)).toEqual({ start: 0, end: 3 });
  });
  it('draws nothing for no rows and refuses nonsense', () => {
    expect(gdListWindow(0, 'desktop', 0, 560)).toEqual({ start: 0, end: 0 });
    expect(() => gdListWindow(-1, 'desktop', 0, 560)).toThrow();
    expect(() => gdListWindow(5, 'desktop', 0, Number.NaN)).toThrow();
  });
});

describe('the drawn rows', () => {
  it('adds the pinned rows outside the window, in order, once each', () => {
    expect(gdDrawnRows({ start: 10, end: 13 }, 500, [400, 12, 9, null])).toEqual([
      9, 10, 11, 12, 400,
    ]);
  });
  it('drops pins past either end (the neighbour of the first or last row)', () => {
    expect(gdDrawnRows({ start: 0, end: 2 }, 3, [-1, 3, 2])).toEqual([0, 1, 2]);
  });
});

describe('the row press', () => {
  it('scales to .98, not the shared .96', () => {
    expect(gdRowPressLook(true, false)).toEqual({ scale: 0.98, opacity: 1 });
    expect(gdRowPressLook(false, false)).toEqual({ scale: 1, opacity: 1 });
  });
  it('reduced motion dims to .8 and never scales', () => {
    expect(gdRowPressLook(true, true)).toEqual({ scale: 1, opacity: 0.8 });
  });
});
