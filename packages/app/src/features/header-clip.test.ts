import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// A rounded top corner on a screen's scroller slices a header control at the column's edge (ruling O314: Tools,
// then Clients and Inbox). Every Glass Deck screen column scrolls in the shared `GdScreenScroll`, which cannot be
// rounded unless it widens into the gutters and pads back (glass-deck/gd-screen-scroll-web-css.ts). This scan
// fails when a feature draws a scroller of its own or rounds one.
const root = path.resolve(import.meta.dirname);
const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !/\.(test|native)\.tsx?$/.test(f))
  .map((f) => ({ name: f, source: readFileSync(path.join(root, f), 'utf8') }));

// Scrollers that are not a screen's column: how many each file keeps, and why.
const OWN_SCROLLERS: Record<string, number> = {
  // A list in a rounded tray, under a title row that stays outside it (desktop Clients, Today's rail).
  'clients/clients-column.tsx': 1,
  'today-deck/today-rail.tsx': 1,
  // The pane that scrolls inside its rounded glass card, padded 12 on each side (client page design.md 3.1),
  // and the menu.
  'client-page/client-page-web-css.ts': 2,
  // Not Glass Deck screen columns: the signed-out sign-in stage and the old screens' shell (native first).
  'auth/auth-stage.tsx': 1,
  'shell/app-screen.tsx': 1,
};

const SCROLLING_CSS = /\{[^}]*overflow(-y)?:(hidden )?(auto|scroll)[^}]*\}/g;
const TOP_RADIUS_CSS = /border-radius:(?!0[;}])\S+|border-top-(left|right)-radius/;
const TOP_RADIUS_RN = /borderTop(Start|End|Left|Right)Radius/;
// A vertical React Native scroller: an opening `<ScrollView` tag (up to a `>` that is not an arrow) with no `horizontal`.
const verticalScrollViews = (source: string) =>
  (source.match(/<ScrollView\b[\s\S]*?(?<!=)>/g) ?? []).filter(
    (tag) => !/\bhorizontal\b/.test(tag),
  );

describe('screen scrollers', () => {
  it('scans the features folder', () => {
    expect(files.map((f) => f.name)).toEqual(
      expect.arrayContaining(['clients/clients-column.tsx', 'tools-deck/tools-web-css.ts']),
    );
  });

  it.each(files)('$name does not draw a scrolling column of its own', ({ name, source }) => {
    const own = verticalScrollViews(source).length + (source.match(SCROLLING_CSS) ?? []).length;
    expect(own, 'use GdScreenScroll').toBe(OWN_SCROLLERS[name] ?? 0);
    expect(source, 'a .scroll column belongs to GdScreenScroll').not.toMatch(/\.scroll\{/);
  });

  it.each(files)('$name does not round the top of a scroller', ({ source }) => {
    for (const rule of source.match(SCROLLING_CSS) ?? []) expect(rule).not.toMatch(TOP_RADIUS_CSS);
    if (verticalScrollViews(source).length > 0) expect(source).not.toMatch(TOP_RADIUS_RN);
  });
});
