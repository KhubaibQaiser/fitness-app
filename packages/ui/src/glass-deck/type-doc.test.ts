import { describe, expect, it } from 'vitest';
import { designDoc, docTypeRows } from './doc-tables';
import { GD_TYPE_ROLES, type GdBreakpoint, type GdMetric, type GdTypeRole } from './type-roles';

/** Doc table columns after the role name: face, weight, phone, desktop, 1024 to 1279, tracking. */
const COL = { face: 0, weight: 1, phone: 2, desktop: 3, compact: 4, tracking: 5 } as const;

type Check = {
  /** Start of the doc row's first cell. */
  row: string;
  /** A variant the doc names inside another role's cell: what that cell says, by width. */
  says?: Partial<Record<GdBreakpoint, (m: GdMetric) => RegExp>>;
  /** Where the face, weight or tracking of this role are written in the doc, when not in the row's columns. */
  skip?: ('face' | 'weight' | 'tracking')[];
  /**
   * From 1024 the role is the page header's (9.33, O282), which wins over section 5's desktop columns: the
   * first cell of its row in 9.33's page header table.
   */
  header?: 'Title' | 'Date';
};

/** A row of 9.33's page header table: its "Rule" cell. */
const headerRule = (part: string): string => {
  const line = designDoc()
    .split('\n')
    .find((l) => l.startsWith(`| ${part} `) && l.includes('`f-'));
  if (line === undefined) throw new Error(`doc 9.33 page header table has no "${part}" row`);
  return line.split('|')[2]?.trim() ?? '';
};

const ROWS: Record<GdTypeRole, Check> = {
  screenTitle: { row: 'Screen title', header: 'Title' },
  date: { row: 'Date under the title', header: 'Date' },
  cardName: { row: 'Card name' },
  cardNameShort: {
    row: 'Card name',
    says: { phone: (m) => new RegExp(`${m.size}/${m.line} on a short card`) },
  },
  cardFigure: { row: 'Card figure' },
  cardFigureShort: {
    row: 'Card figure',
    says: { phone: (m) => new RegExp(`${m.size}/${m.line} short`) },
  },
  cardUnit: { row: 'Card unit' },
  body: { row: 'Body, reason line' },
  caption: { row: 'Caption, strip' },
  kindLabel: { row: 'Kind label' },
  cardBackName: { row: 'Name on the card back' },
  smallLabel: { row: 'Small label' },
  segmentedLabel: { row: 'Segmented control label' },
  filterTabLabel: {
    row: 'Segmented control label',
    says: { phone: (m) => new RegExp(`\\(${m.size}/${m.line} on phone filter tabs\\)`) },
  },
  dockLabel: { row: 'Dock label' },
  ringFigure: { row: 'Ring figure' },
  weekText: { row: 'Week text' },
  weekTotal: {
    row: 'Week text',
    says: {
      desktop: (m) => new RegExp(`total 650 ${m.size}/${m.line} display`),
      compact: (m) => new RegExp(`total ${m.size}/${m.line}`),
    },
    skip: ['face', 'weight'],
  },
  tokenInitials: { row: 'Token initials' },
  smallInitials: { row: 'Search row initials' },
  tokenMore: {
    row: 'Token initials',
    says: { phone: (m) => new RegExp(`"\\+N" token ${m.size}`) },
  },
  button: {
    row: 'Button',
    says: {
      phone: (m) => new RegExp(`${m.size} elsewhere`),
      compact: (m) => new RegExp(`^${m.size}$`),
      desktop: (m) => new RegExp(`^${m.size}$`),
    },
  },
  buttonTodayRow: {
    row: 'Button',
    says: { phone: (m) => new RegExp(`${m.size} on the phone Today row`) },
  },
  emptyNoteTitle: { row: 'Empty note title' },
  emptyNoteLine: { row: 'Empty note line' },
  heroLine: { row: 'Hero line' },
  heroLineSecond: {
    row: 'Hero line',
    says: { phone: (m) => new RegExp(`second sentence ui 400 ${m.size}/${m.line}`) },
    skip: ['face', 'weight', 'tracking'],
  },
  dragStamp: { row: 'Drag stamp' },
  listRowName: { row: 'List row name' },
  listRowStatus: { row: 'List row status line' },
  listRowFigure: { row: 'List row figure' },
  chartNotePill: { row: 'Weigh-in chart note pill' },
  fieldLabel: { row: 'Field label' },
  fieldValue: { row: 'Field value' },
  fieldHelper: { row: 'Field helper line' },
  fieldError: { row: 'Field error line' },
  codeDigit: { row: 'Code cell digit' },
  searchKeyCap: { row: 'Search key cap' },
  chipLabel: { row: 'Chips in the search plate' },
  scrubberBubble: { row: 'Scrubber bubble' },
  sheetTitle: { row: 'Sheet title' },
  toastText: { row: 'Toast text' },
  toastDetail: { row: 'Toast second line' },
};

const checksByRole = new Map<string, Check>(Object.entries(ROWS));
const table = docTypeRows();
const rowOf = (prefix: string): string[] => {
  const hits = [...table].filter(([name]) => name.startsWith(prefix));
  const [hit] = hits;
  if (hit === undefined || hits.length !== 1) {
    throw new Error(`doc type table: ${hits.length} rows start "${prefix}"`);
  }
  return hit[1];
};

/** "same" means the column to its left in the doc's own order (compact reads desktop, desktop reads phone). */
const cellAt = (cells: string[], bp: GdBreakpoint): string => {
  const cell = cells[COL[bp]] ?? '';
  if (cell.startsWith('same as')) return cellAt(cells, 'desktop');
  if (cell.startsWith('same')) return cellAt(cells, bp === 'compact' ? 'desktop' : 'phone');
  return cell;
};

const em = (t: number) => `${String(t).replace('0.', '.')}em`;
const BREAKPOINTS: GdBreakpoint[] = ['phone', 'compact', 'desktop'];

describe('Today type roles against the doc table of section 5 (phone, 1024 to 1279, desktop)', () => {
  it('names a doc row for every role the build has', () => {
    expect(Object.keys(ROWS).sort()).toEqual(Object.keys(GD_TYPE_ROLES).sort());
  });

  describe.each(Object.entries(GD_TYPE_ROLES))('%s', (role, spec) => {
    const check = checksByRole.get(role);
    if (check === undefined) throw new Error(`no doc row configured for type role ${role}`);
    const cells = rowOf(check.row);

    it.each(BREAKPOINTS)('size and line height at %s', (bp) => {
      const metric: GdMetric | null = spec.metric[bp];
      if (check.header !== undefined && bp !== 'phone') {
        expect(headerRule(check.header)).toMatch(new RegExp(`^${metric?.size}/${metric?.line} `));
        return;
      }
      const cell = cellAt(cells, bp);
      if (metric === null) {
        // A variant the doc names inside another role's cell (a short card) is drawn at one width only.
        if (check.says === undefined) expect(cell).toMatch(/^(hidden|n\/a)/);
        return;
      }
      const says = check.says?.[bp];
      if (says !== undefined) {
        expect(cell).toMatch(says(metric));
        return;
      }
      // A variant is checked only at the widths where the doc names it (build-log 1.14).
      if (check.says !== undefined) return;
      const { size, line } = metric;
      expect(cell).toMatch(new RegExp(`^${size}(?!\\d)`));
      if (line === null) return;
      // "Line height 1": written `/1`, `/size`, ", line height 1", or, in the narrower columns, as the bare size.
      expect(cell).toMatch(
        line === size
          ? new RegExp(`^${size}(\\s*\\(.*\\))?($|/1\\b|/${size}\\b|.*line height 1)`)
          : new RegExp(`^${size}/${line}`),
      );
    });

    it('face, weight and tracking', () => {
      const skip = check.skip ?? [];
      if (!skip.includes('face')) expect(cells[COL.face]).toBe(spec.face);
      if (!skip.includes('weight')) {
        expect(cells[COL.weight]).toContain(String(spec.weight));
        if ('weightAlt' in spec) expect(cells[COL.weight]).toContain(String(spec.weightAlt));
      }
      if (skip.includes('tracking')) return;
      for (const bp of BREAKPOINTS) {
        if (spec.metric[bp] === null) continue;
        const doc = (
          check.header !== undefined && bp !== 'phone'
            ? headerRule(check.header)
                .replace(/^.*weight \d+,? ?/, '')
                .replace(/^`.*$/, '0')
            : (cells[COL.tracking] ?? '')
        ).replace(/\u2212/g, '-');
        const t = spec.tracking[bp];
        if (t === 0) expect(doc, bp).toMatch(/^0/);
        else expect(doc, bp).toContain(em(t));
      }
    });
  });
});
