import { describe, expect, it } from 'vitest';
import { docRows } from './doc-tables';
import { parseGdShapes } from './gd-icon-shape-parts';
import { GD_ICON_SHAPES, type GdIconName } from './gd-icon-shapes';
import { GD_ICON_USES } from './gd-icon-strokes';

/** The doc's `right` and `left`, renamed in code because the repo bans physical direction names as keys. */
const DOC_NAME: Partial<Record<GdIconName, string>> = { rightArrow: 'right', leftArrow: 'left' };

describe('Glass Deck icons', () => {
  const rows = docRows('## 8.', '## 9.');
  it.each(Object.keys(GD_ICON_SHAPES) as GdIconName[])(
    '%s is the doc string, character for character',
    (name) => {
      expect(GD_ICON_SHAPES[name]).toBe(rows.get(DOC_NAME[name] ?? name)?.[1]);
    },
  );
  it('has the icons Today and auth use', () => {
    expect(Object.keys(GD_ICON_SHAPES).sort()).toEqual(
      'flag clock doc check up rightArrow today users tools turn scale note ne se flat user alert warn off leftArrow mail lock'
        .split(' ')
        .sort(),
    );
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
    });
  });
});
