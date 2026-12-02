import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { COMPILED_BRAND } from '../theme/tenant-brand';
import { BRAND_KEYS, brandThemeKeys, deriveBrandTheme, withTenantBrand } from './brand-theme';
import { contrast } from './contrast';
import { themes } from './floodlight.generated';
import { legacyAliases } from './legacy-aliases';

// The brand's fill (action.bg and its hover and pressed steps) is under 3:1 on light surfaces for a pale brand
// such as Sunflower (1.50:1), so text and icons take the text-safe tones instead (rulings: "F1c fixes them").
const FILL = new Set<string>(['actionBg', 'actionBgHover', 'actionBgPressed']);
for (const [name, key] of Object.entries(legacyAliases)) if (FILL.has(key)) FILL.add(name);
const THEME_KEYS = new Set<string>([
  ...Object.keys(themes.light),
  ...BRAND_KEYS,
  ...Object.keys(legacyAliases),
]);

// Names that carry a text or icon colour: `color` (Tamagui, React Native and icon props) and variables such as
// `iconColor`. Fill, border and stroke colours are graphics with their own rules, so they are not checked.
const COLOUR_NAME = /^(color|\w*Color)$/;
const GRAPHIC_NAME = /^(background|border|shadow|outline|stroke|fill|track)/i;

/** Theme keys an expression can produce: string literals (with Tamagui's `hover:` forms), `theme.primary`, and
 * same-file constants it names, followed to their initialisers. */
const keysIn = (node: ts.Node, consts: Map<string, ts.Expression>, seen = new Set<string>()) => {
  const hits: string[] = [];
  const visit = (n: ts.Node): void => {
    // A ternary yields only its branches; its condition (`tone === 'primary'`) names a tone, not a colour.
    if (ts.isConditionalExpression(n)) {
      visit(n.whenTrue);
      visit(n.whenFalse);
      return;
    }
    // Property names (`{ color: x }`, `theme.color`) are names, not references to a same-named constant.
    if (ts.isPropertyAssignment(n)) {
      visit(n.initializer);
      return;
    }
    if (ts.isPropertyAccessExpression(n)) {
      if (THEME_KEYS.has(n.name.text)) hits.push(n.name.text);
      visit(n.expression);
      return;
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
      for (const word of n.text.split(/\s+/)) {
        const key = word.replace(/^\w+:/, '').replace(/^\$/, '');
        if (THEME_KEYS.has(key)) hits.push(key);
      }
    else if (ts.isIdentifier(n) && consts.has(n.text) && !seen.has(n.text)) {
      seen.add(n.text);
      const init = consts.get(n.text);
      if (init) hits.push(...keysIn(init, consts, seen));
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hits;
};

/** Every JSX attribute, object property and variable in `source` with its value, and the file's constants. */
const sites = (source: string, file: string) => {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const consts = new Map<string, ts.Expression>();
  const checks: [ts.Node, string, ts.Node][] = [];
  const nameOf = (n: ts.Node) => (ts.isIdentifier(n) || ts.isStringLiteral(n) ? n.text : '');
  const collect = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) {
      consts.set(n.name.text, n.initializer);
      checks.push([n, n.name.text, n.initializer]);
    } else if (ts.isJsxAttribute(n) && n.initializer)
      checks.push([n, nameOf(n.name), n.initializer]);
    else if (ts.isPropertyAssignment(n)) checks.push([n, nameOf(n.name), n.initializer]);
    ts.forEachChild(n, collect);
  };
  collect(sf);
  return { sf, consts, checks };
};

/** `line: what` for each text or icon colour in `source` that resolves to the brand fill. */
// Not followed: keys passed as call arguments, imported constants or maps, `function` declarations, a destructured
// `useTheme()`, SVG `fill` on glyphs, `colors` arrays, and text drawn on the fill in white (review N2).
const fillTextColours = (source: string, file = 'inline.tsx') => {
  const { sf, consts, checks } = sites(source, file);
  return checks
    .filter(([, name]) => COLOUR_NAME.test(name) && !GRAPHIC_NAME.test(name))
    .flatMap(([at, name, value]) => {
      const hits = keysIn(value, consts).filter((key) => FILL.has(key));
      if (hits.length === 0) return [];
      const line = sf.getLineAndCharacterOfPosition(at.getStart(sf)).line + 1;
      return [`${file}:${line}: ${name} uses ${[...new Set(hits)].join(', ')}`];
    });
};

const sources = (dir: URL): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(url);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [fileURLToPath(url)]
      : [];
  });

describe('text and icons never take the brand fill colour', () => {
  it.each([
    ['a colour prop', '<Text color="primary" />', 1],
    ['a $ key', '<Spinner color="$actionBg" />', 1],
    ['a ternary', "<Text color={on ? 'primary' : 'textMuted'} />", 1],
    ['a style object', "const s = { color: 'primaryHover' };", 1],
    ['a Tamagui press form', "const s = { color: 'textMuted press:accentBg' };", 1],
    ['a colour variable', "const iconColor = on ? 'primary' : 'textMuted';", 1],
    ['a map lookup', "const FG = { a: 'primary' };\n<Text color={FG[tone]} />", 1],
    ['a theme read', 'const p = theme.primary?.val;\nconst s = { today: { color: p } };', 1],
    ['a tone in a condition', "const valueColor = tone === 'primary' ? 'actionText' : 'color';", 0],
    ['a fill', '<YStack backgroundColor="primary" borderColor="primary" />', 0],
    ['a stroke', 'const strokeColor = theme.primary?.val;\n<Path stroke={strokeColor} />', 0],
    ['the text-safe tone', '<Text color="actionText" />', 0],
  ])('the check flags %s', (_, source, count) => {
    expect(fillTextColours(source)).toHaveLength(count);
  });

  // It parses every source file, which took 5.3 s on a busy CI runner (vitest's default limit is 5 s).
  it('holds in packages/ui and packages/app', () => {
    const found = [
      new URL('../', import.meta.url),
      new URL('../../../app/src/', import.meta.url),
    ].flatMap((dir) =>
      sources(dir).flatMap((file) =>
        fillTextColours(readFileSync(file, 'utf8'), file.replace(/^.*\/packages\//, 'packages/')),
      ),
    );
    expect(found).toEqual([]);
  }, 30_000);
});

const REPO = new URL('../../../../', import.meta.url);
/** For each attribute, property or variable called `name` in the file, the sorted theme keys its value gives. */
const keySets = (path: string, name: string) => {
  const { consts, checks } = sites(readFileSync(new URL(path, REPO), 'utf8'), path);
  return checks
    .filter(([, n]) => n === name)
    .map(([, , value]) => [...new Set(keysIn(value, consts))].sort());
};
const shipped = (mode: 'light' | 'dark'): Record<string, string> =>
  withTenantBrand(themes[mode], brandThemeKeys(deriveBrandTheme(COMPILED_BRAND), mode));

const UI = 'packages/ui/src/components/';
const APP = 'packages/app/src/features/';
// The owner's ruling on F5b Q1 replaced the date picker with the kit calendar: its day, month and year
// cells carry O94's ink label and O101's border tone now.
const DAY = `${UI}calendar-day.tsx`;
const MONTH = `${UI}calendar-months.tsx`;
const YEAR = `${UI}calendar-years.tsx`;
const CHIPS = `${APP}dietary/dietary-chips.tsx`;
const CHIP_BEFORE = 'coachAccentText color danger';
const SWITCH = `${UI}ios-switch.tsx`;
const BADGE = `${UI}badge.tsx`;
const NODE = `${APP}client-journey/client-journey-node.tsx`;
const SHELL = `${APP}shell/shell-sidebar.tsx`;
const HERO = `${UI}metric-hero.tsx`;
const HERO_BEFORE = 'actionText color danger success warning';
const HERO_AFTER = 'actionText color danger statusWarningText success';
const VERDICT_BEFORE = 'danger success textMuted warning';
const VERDICT_AFTER = 'danger statusWarningWashText success textMuted';
const WARN_WASH = 'statusWarningWash';
const STAT_AFTER = 'color danger statusWarningText success';
const ADHERENCE = `${APP}client-journey/journey-adherence-score.tsx`;
const GOALS = `${APP}nutrition-criteria/goals-panel.tsx`;
const TOAST = `${UI}gymos-toast.tsx`;
const SUCCESS_WT = 'statusSuccessWashText';

type Place = [file: string, name: string, before: string, after: string, on: string, bar: number];
// Rulings O94, O97 and O98 and the owner's answers on F1c: each place's theme keys before and after (space
// separated), and the key it gains, checked on what it is drawn against with Sunflower in light and dark.
// F1c's date picker rows. The picker's file is gone, and the calendar's files are new with no "before"
// to rule out, so these rows check only that the place carries the brand key and that the key passes on
// what it is drawn against (review of PR 224: invented "before" sets could never fail).
type NewPlace = [
  file: string,
  name: string,
  keys: string,
  brandKey: string,
  on: string,
  bar: number,
];
const CALENDAR: NewPlace[] = [
  // The selected day, month and year labels: O94's ink on the Sunflower fill.
  [DAY, 'color', 'actionFg fgDisabled fgPrimary fgSecondary', 'actionFg', 'actionBg', 4.5],
  [MONTH, 'color', 'actionFg fgDisabled fgPrimary', 'actionFg', 'actionBg', 4.5],
  [YEAR, 'color', 'actionFg fgPrimary', 'actionFg', 'actionBg', 4.5],
  // The selected cells' edge and the today ring: O101's border tone on the calendar's bg.raised.
  [DAY, 'borderColor', 'actionBorder', 'actionBorder', 'bgRaised', 3],
  [MONTH, 'borderColor', 'actionBorder', 'actionBorder', 'bgRaised', 3],
  [YEAR, 'borderColor', 'actionBorder', 'actionBorder', 'bgRaised', 3],
];

const MOVED: Place[] = [
  [`${UI}segmented-control.tsx`, 'borderBottomColor', 'primary', 'actionBorder', 'bgSurface', 3],
  [SWITCH, 'backgroundColor', 'elevatedBg primary', 'actionBorder elevatedBg', 'bgSurface', 3],
  [CHIPS, 'borderColor', 'danger primary', 'actionBorder danger', 'bgSurface', 3],
  [CHIPS, 'color', CHIP_BEFORE, 'actionWashText color danger', 'actionWash', 4.5],
  [NODE, 'borderColor', 'danger primary', 'actionBorder danger', 'bgCanvas', 3],
  // F6 moved the sidebar out of app-shell.tsx; its selected label keeps the wash text tone on the wash.
  [SHELL, 'color', 'coachAccentText fgPrimary', 'actionWashText fgPrimary', 'actionWash', 4.5],
  [`${UI}alert-banner.tsx`, 'fg', 'warning', 'statusWarningWashText', WARN_WASH, 4.5],
  [BADGE, 'warning', 'warning', 'statusWarningWashText', WARN_WASH, 4.5],
  [BADGE, 'success', 'success', 'statusSuccessWashText', 'statusSuccessWash', 4.5],
  [BADGE, 'milestone', 'milestoneText', 'accentAquaWashText', 'accentAquaWash', 4.5],
  [HERO, 'valueColor', HERO_BEFORE, HERO_AFTER, 'bgHover', 4.5],
  [`${APP}check-in/index.tsx`, 'VERDICT_ICON_FG', VERDICT_BEFORE, VERDICT_AFTER, WARN_WASH, 3],
  [`${APP}check-in/detail.tsx`, 'VERDICT_ICON_FG', VERDICT_BEFORE, VERDICT_AFTER, WARN_WASH, 3],
  [`${UI}stat.tsx`, 'valueColor', 'color danger success warning', STAT_AFTER, 'bgSurface', 4.5],
  [ADHERENCE, 'foreground', 'warning', 'statusWarningWashText', WARN_WASH, 4.5],
  // The owner's answer "every status colour": the same rule for success and danger text on their washes.
  [`${UI}alert-banner.tsx`, 'fg', 'success', 'statusSuccessWashText', 'statusSuccessWash', 4.5],
  [ADHERENCE, 'foreground', 'success', 'statusSuccessWashText', 'statusSuccessWash', 4.5],
  [ADHERENCE, 'foreground', 'danger', 'statusDangerWashText', 'statusDangerWash', 4.5],
  [`${UI}stat.tsx`, 'color', 'danger success', `danger ${SUCCESS_WT}`, 'statusSuccessWash', 4.5],
  [GOALS, 'paceColor', 'color danger success', `color danger ${SUCCESS_WT}`, 'bgHover', 4.5],
  // O96's rule: brand text on the hover grey takes the wash text tone. The toast's action, resting and hovered.
  [TOAST, 'color', 'actionText fgInverse', 'actionWashText fgInverse', 'bgRaised', 4.5],
  [TOAST, 'color', 'actionText fgInverse', 'actionWashText fgInverse', 'bgHover', 4.5],
  // F5c (#238): the calm chip's words on a hovered or focused row (statusSuccessText was 4.28:1 in light).
  [`${UI}status-chip.tsx`, 'fg', 'statusSuccessText', SUCCESS_WT, 'bgHover', 4.5],
];

describe('the labels, selection marks and warning texts F1c moves', () => {
  it.each(MOVED)('%s %s', (file, name, before, after, on, bar) => {
    const keys = (list: string) => list.split(' ').filter(Boolean);
    const found = keySets(file, name);
    expect(found).toContainEqual(keys(after));
    expect(found).not.toContainEqual(keys(before));
    const [gained, ...more] = keys(after).filter((key) => !keys(before).includes(key));
    if (gained === undefined || more.length > 0) throw new Error(`${name}: expected one new key`);
    for (const mode of ['light', 'dark'] as const) {
      const t = shipped(mode);
      expect(
        contrast(t[gained] ?? '', t[on] ?? ''),
        `${gained} on ${on}, ${mode}`,
      ).toBeGreaterThanOrEqual(bar);
    }
  });

  it.each(CALENDAR)('%s %s (the kit calendar)', (file, name, list, brandKey, on, bar) => {
    expect(keySets(file, name)).toContainEqual(list.split(' ').filter(Boolean));
    for (const mode of ['light', 'dark'] as const) {
      const t = shipped(mode);
      expect(
        contrast(t[brandKey] ?? '', t[on] ?? ''),
        `${brandKey} on ${on}, ${mode}`,
      ).toBeGreaterThanOrEqual(bar);
    }
  });

  // At 80% opacity the 9px "/10" stayed under 4.5:1 even in the wash text tones (4.05 success, 4.21 warning).
  it('draws the adherence score at full opacity, so its "/10" keeps the wash text tone', () => {
    const { checks } = sites(readFileSync(new URL(ADHERENCE, REPO), 'utf8'), ADHERENCE);
    expect(checks.filter(([, name]) => name === 'opacity')).toEqual([]);
  });

  // The owner's answer on the roster filter: the selected pill keeps the fill and its ink label and gains the
  // border tone as a 1px edge; every pill reserves that 1px (padding 13px to 12px), so nothing moves.
  it('edges the selected roster filter pill without moving any pill', () => {
    const file = `${APP}roster/index.tsx`;
    const sf = ts.createSourceFile(
      file,
      readFileSync(new URL(file, REPO), 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const pills: Record<string, string>[] = [];
    const visit = (n: ts.Node): void => {
      if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
        const attrs = Object.fromEntries(
          n.attributes.properties.flatMap((a) =>
            ts.isJsxAttribute(a) && a.initializer
              ? [[a.name.getText(sf), a.initializer.getText(sf)]]
              : [],
          ),
        );
        if (attrs.role === '"tab"') pills.push(attrs);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
    expect(pills).toHaveLength(1);
    expect(pills[0]).toMatchObject({
      borderWidth: '{1}',
      paddingHorizontal: '"xl"',
      borderColor: "{selected ? 'actionBorder' : 'transparent'}",
    });
    for (const mode of ['light', 'dark'] as const) {
      const t = shipped(mode);
      expect(contrast(t.actionBorder ?? '', t.bgHover ?? ''), mode).toBeGreaterThanOrEqual(3);
    }
  });
});
