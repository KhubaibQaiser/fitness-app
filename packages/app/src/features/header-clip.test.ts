import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// A rounded top corner on a screen's scroller slices a header control at the column's edge (ruling O314: Tools,
// then Clients and Inbox). Every Glass Deck screen column scrolls in the shared `GdScreenScroll`, which is square
// at all times (glass-deck/gd-screen-scroll-web-css.ts; B11).
// This scan fails when a feature or a Glass Deck part draws a scroller of its own or rounds one.
const src = path.resolve(import.meta.dirname, '..');
const files = ['features', 'glass-deck'].flatMap((dir) =>
  readdirSync(path.join(src, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !/\.(test|native)\.tsx?$/.test(f))
    .map((f) => ({
      name: dir === 'features' ? f : `${dir}/${f}`,
      source: readFileSync(path.join(src, dir, f), 'utf8'),
    })),
);

// Scrollers that are not a screen's column: how many each file keeps, and why.
const OWN_SCROLLERS: Record<string, number> = {
  // A list in a rounded tray, under a title row that stays outside it (desktop Clients, Today's rail).
  'clients/components/clients-column.tsx': 1,
  'today-deck/components/today-rail/today-rail.tsx': 1,
  // The pane that scrolls inside its rounded glass card, padded 12 on each side (client page design.md 3.1),
  // the menu, and the note editor's text box (a field capped at 240 px, not a column).
  'client-page/client-page-web-css.ts': 3,
  'plan-deck/plan-deck-edit-css.ts': 1,
  'meal-instructions-deck/meal-instructions-web-css.ts': 1,
  // The Plan screen's content scrolls inside its full-size glass pane, like the client page (ruling O347, a named
  // ADR-0025 exception); the strip inside it is square and sticky (plan design.md 3.1, 4).
  'plan-deck/plan-deck-web-css.ts': 1,
  'intake-deck/intake-web-css.ts': 1,
  // Not Glass Deck screen columns: the signed-out sign-in stage and the old screens' shell (native first).
  'auth/components/auth-stage.tsx': 1,
  'shell/app-screen/components/app-screen-body.tsx': 1,
  // Lists inside a dialog or a sheet, not a screen's column: the command palette's results and the sheet's body.
  'shell/command-palette/palette-web-css.ts': 1,
  'task-form/task-form-web-css.ts': 1,
  'plan-deck/plan-deck-reason-css.ts': 1,
  'glass-deck/gd-sheet/gd-sheet.tsx': 1,
  // The shared scroller itself.
  'glass-deck/gd-screen-scroll/gd-screen-scroll.tsx': 1,
};
// The desktop Clients tray is rounded by design (shared 9.16, radius 28): its title row stays outside it and its
// rows sit 8 in from every edge, so nothing is flush with its curve.
const ROUNDED_TRAYS = new Set(['clients/components/clients-column.tsx']);

const SCROLLING_CSS = /\{[^}]*overflow(-y)?:(hidden )?(auto|scroll)[^}]*\}/g;
// Any scrolling overflow, in a CSS string, a style object or a Tamagui prop (`overflowY="auto"`).
const SCROLLING_ANY = /overflow(?:-y|Y)?\s*[:=]\s*['"]?(?:hidden )?(?:auto|scroll)\b/g;
const TOP_RADIUS_CSS = /border-radius:(?!0[;}])\S+|border-top-(left|right)-radius/;
const TOP_RADIUS_RN = /borderTop(Start|End|Left|Right)Radius/;
const ANY_RADIUS_RN = /border\w*Radius/;
// A vertical React Native scroller: an opening `<ScrollView`, `<Animated.ScrollView`, `<FlatList` or `<SectionList`
// tag (up to a `>` that is not an arrow) with no `horizontal`, or a styled ScrollView.
const scrollerTags = (source: string) =>
  (
    source.match(/<(?:Animated\.)?(?:ScrollView|FlatList|SectionList)\b[\s\S]*?(?<!=)>/g) ?? []
  ).filter((tag) => !/\bhorizontal\b/.test(tag));
const verticalScrollViews = (source: string) => [
  ...scrollerTags(source),
  ...(source.match(/styled\(\s*(?:Animated\.)?ScrollView\b/g) ?? []),
];
const scrollingRules = (source: string) => [
  ...(source.match(SCROLLING_CSS) ?? []),
  ...(source.replace(SCROLLING_CSS, '').match(SCROLLING_ANY) ?? []),
];

describe('screen scrollers', () => {
  it('scans the features folder', () => {
    expect(files.map((f) => f.name)).toEqual(
      expect.arrayContaining([
        'clients/components/clients-column.tsx',
        'tools-deck/tools-web-css.ts',
      ]),
    );
  });

  it.each(files)('$name does not draw a scrolling column of its own', ({ name, source }) => {
    const own = verticalScrollViews(source).length + scrollingRules(source).length;
    expect(own, 'use GdScreenScroll').toBe(OWN_SCROLLERS[name] ?? 0);
    expect(source, 'a .scroll column belongs to GdScreenScroll').not.toMatch(/\.scroll\{/);
  });

  it.each(files)('$name does not round the top of a scroller', ({ name, source }) => {
    for (const rule of source.match(SCROLLING_CSS) ?? []) expect(rule).not.toMatch(TOP_RADIUS_CSS);
    if (verticalScrollViews(source).length > 0) expect(source).not.toMatch(TOP_RADIUS_RN);
    if (!ROUNDED_TRAYS.has(name))
      for (const tag of scrollerTags(source)) expect(tag).not.toMatch(ANY_RADIUS_RN);
  });

  it.each([
    'clients/components/clients-column.tsx',
    'inbox/components/inbox-column.tsx',
    'tools-deck/tools-screen.tsx',
  ])('%s does not pass its scroller a pin or a radius (B11)', (name) => {
    const source = files.find((f) => f.name === name)?.source ?? '';
    const tag = /<GdScreenScroll\b[\s\S]*?(?<!=)>/.exec(source)?.[0] ?? '';
    expect(tag).not.toMatch(/\bpinned=|\bpinRadius=/);
  });

  it("Tools' phone help button does not reach above the scroller's top edge", () => {
    const source = files.find((f) => f.name === 'tools-deck/tools-web-css.ts')?.source ?? '';
    // The first `.head` and `.hb` rules are the phone's: the head's top padding must cover the button's negative margin.
    const headTop = Number(/\.head\{[^}]*padding:(\d+)(?:px)?[ ;]/.exec(source)?.[1]);
    const buttonTop = Number(/\.hb\{[^}]*margin:(-?\d+)px/.exec(source)?.[1]);
    expect(headTop + buttonTop).toBeGreaterThanOrEqual(0);
  });

  it('catches every scroller form', () => {
    expect(
      verticalScrollViews('<FlatList data={a} /><SectionList x /><Animated.ScrollView>'),
    ).toHaveLength(3);
    expect(verticalScrollViews('const S = styled(ScrollView, {})')).toHaveLength(1);
    expect(
      scrollingRules(`{ overflowY: 'auto' } <View overflowY="scroll"> overflow: 'scroll'`),
    ).toHaveLength(3);
    expect(scrollingRules('.a{overflow-y:auto;}')).toHaveLength(1);
    expect('<FlatList style={{ borderRadius: 24 }}>').toMatch(ANY_RADIUS_RN);
  });
});
