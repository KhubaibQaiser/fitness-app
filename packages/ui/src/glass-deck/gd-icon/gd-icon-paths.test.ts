import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { docRows } from '../doc-tables';
import { parseGdShapes } from './gd-icon-shape-parts';
import { GD_ICON_SHAPES, type GdIconName } from './gd-icon-shapes';
import { GD_ICON_USES } from './gd-icon-strokes';

const SHARED_DOC = readFileSync(
  new URL('../../../../../docs/revamp/design/shared/design.md', import.meta.url),
  'utf8',
);

const PLAN_DOC = readFileSync(
  new URL('../../../../../docs/revamp/design/plan/design.md', import.meta.url),
  'utf8',
);

/** The doc's `right` and `left`, renamed in code because the repo bans physical direction names as keys. */
const DOC_NAME: Partial<Record<GdIconName, string>> = { rightArrow: 'right', leftArrow: 'left' };

/** The theme toggle's icons: the doc's table now has their path data (Inbox, 2026-12-09), so they are also kept off the box edge for the round caps. */
const THEME_ICONS = ['sun', 'moon'] as const;

/** Tools' shapes that the doc writes outside section 8's table (its note on `target`; 9.27's `food`). */
const OUTSIDE_TABLE = [
  'target',
  'food',
  'chevronLeft',
  'dots',
  'edit',
  'phone',
  'dl',
  'path',
  'ul',
  'ol',
  'trend',
  'caution',
] as const satisfies readonly GdIconName[];

const PLAN_ICONS = ['minus', 'swap'] as const satisfies readonly GdIconName[];

describe('Glass Deck icons', () => {
  const rows = docRows('## 8.', '## 9.');
  it.each(OUTSIDE_TABLE)('%s is written in the shared doc, character for character', (name) => {
    expect(SHARED_DOC).toContain(`\`${GD_ICON_SHAPES[name]}\``);
  });
  it.each(PLAN_ICONS)('%s is written in the Plan doc, character for character', (name) => {
    const path = /d="([^"]+)"/.exec(GD_ICON_SHAPES[name])?.[1];
    expect(PLAN_DOC).toContain(`\`${path}\``);
  });
  it.each(
    (Object.keys(GD_ICON_SHAPES) as GdIconName[]).filter(
      (name) => ![...OUTSIDE_TABLE, ...PLAN_ICONS].includes(name as never),
    ),
  )('%s is the doc string, character for character', (name) => {
    // The cell's backticked string; the `inbox` row carries a note after it in the same cell.
    expect(GD_ICON_SHAPES[name]).toBe(rows.get(DOC_NAME[name] ?? name)?.[1]?.split('`')[0]);
  });
  it('has the icons Today and auth use', () => {
    expect(Object.keys(GD_ICON_SHAPES).sort()).toEqual(
      'flag clock doc check up rightArrow today users tools turn scale note ne se flat user alert warn off leftArrow mail lock sun moon search x plus sort inbox help down bolt target food chevronLeft dots edit phone dl path ul ol trend caution minus swap'
        .split(' ')
        .sort(),
    );
  });
  it('has a sun and a moon: 24-unit box, shapes only, kept off the edge for the round caps', () => {
    for (const name of THEME_ICONS) {
      expect(rows.has(name)).toBe(true);
      const shapes = parseGdShapes(GD_ICON_SHAPES[name]);
      expect(shapes.length).toBeGreaterThan(0);
      for (const s of shapes) {
        if (s.kind === 'circle') {
          expect(s.cx - s.r).toBeGreaterThanOrEqual(1);
          expect(s.cx + s.r).toBeLessThanOrEqual(23);
        } else {
          // Every number in the path (a coordinate, a step or a radius) fits the box; the arc flags are 0 or 1.
          const numbers = s.d.match(/\d*\.?\d+/g)?.map(Number) ?? [];
          expect(Math.max(...numbers)).toBeLessThanOrEqual(24);
        }
      }
    }
    expect(parseGdShapes(GD_ICON_SHAPES.sun)[0]).toEqual({ kind: 'circle', cx: 12, cy: 12, r: 4 });
  });
  it('reads circles and paths, and refuses other markup', () => {
    expect(parseGdShapes(GD_ICON_SHAPES.clock)).toEqual([
      { kind: 'circle', cx: 12, cy: 12, r: 8.5 },
      { kind: 'path', d: 'M12 7.500V12l3 2' },
    ]);
    expect(() => parseGdShapes('<rect x="1"/>')).toThrow();
    expect(() => parseGdShapes('<path d="M0 0"/>junk')).toThrow();
  });
  it('keeps the size-to-stroke table of section 8', () => {
    expect(GD_ICON_USES).toMatchObject({
      doneStamp: { size: 48, stroke: 2.4 },
      buttonCheck: { size: 24, stroke: 2.4 },
      noteDisc: { size: 24, stroke: 1.75 },
      dock: { size: 22, stroke: 1.75 },
      default: { size: 20, stroke: 1.75 },
      kind: { size: 16, stroke: 2.2 },
      wellHeading: { size: 14, stroke: 2.2 },
      badge: { size: 12, stroke: 2.75 },
      clearSearch: { size: 14, stroke: 2.4 },
    });
  });
});
