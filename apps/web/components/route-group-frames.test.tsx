import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ROUTE_MAP } from '../../../packages/app/src/features/shell/route-map';

/**
 * ADR-0028 W4-shell v2 (O362): the frame of a coach route is its place in the route tree. `(coach)/(viewport)`
 * draws the Glass Deck `<main>` (`RouteEntry.fullViewport`), `(coach)/(panel)` the old panel with its top bar.
 * Each row of the route map has one page, in the group its row names, and the coach 404's catch-all is in
 * `(viewport)`. Nothing is drawn from a store or a slot, and no layout puts a boundary around its children.
 */
const coach = fileURLToPath(new URL('../app/(coach)', import.meta.url));

// A route group's folder adds nothing to the URL.
const isGroup = (name: string) => name.startsWith('(') && name.endsWith(')');

const pages = (dir: string, at: string[] = []): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path, isGroup(name) ? at : [...at, name]);
    return name === 'page.tsx' ? [`/${at.join('/')}`] : [];
  });

// Each folder (relative to `(coach)`) that holds a page.
const pageDirs = (dir: string, at = ''): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pageDirs(path, at === '' ? name : `${at}/${name}`);
    return name === 'page.tsx' ? [at] : [];
  });

const sorted = (list: readonly string[]) => [...list].sort();

describe('the coach route groups', () => {
  const viewport = pages(join(coach, '(viewport)'));
  const panel = pages(join(coach, '(panel)'));

  it('put every page in a frame group: none sits beside the groups', () => {
    expect(sorted(pages(coach))).toEqual(sorted([...viewport, ...panel]));
  });

  it('(viewport) holds the Glass Deck routes of the map and the 404 catch-all', () => {
    const deck = ROUTE_MAP.filter((r) => r.fullViewport === true).map((r) => r.pattern);
    expect(sorted(viewport)).toEqual(sorted([...deck, '/[...missing]']));
  });

  it('(panel) holds every other route of the map', () => {
    const old = ROUTE_MAP.filter((r) => r.fullViewport !== true).map((r) => r.pattern);
    expect(sorted(panel)).toEqual(sorted(old));
  });

  it('(viewport) draws its frame in the group layout', () => {
    expect(readFileSync(join(coach, '(viewport)', 'layout.tsx'), 'utf8')).toContain(
      '<FullViewportFrame>{children}</FullViewportFrame>',
    );
  });

  // One `PanelFrame` for the whole group, so it persists across panel sections (owner, 2026-12-15). The gate of a
  // client's panel routes sits inside it, under its `main`: the 404 draws in the panel until those screens move to
  // the Glass Deck frame (O365).
  it('(panel) draws one PanelFrame in the group layout, and no other layout under it draws a frame', () => {
    expect(readFileSync(join(coach, '(panel)', 'layout.tsx'), 'utf8')).toContain(
      '<PanelFrame>{children}</PanelFrame>',
    );
    const layouts = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return layouts(path);
        return name === 'layout.tsx' ? [path] : [];
      });
    const nested = layouts(join(coach, '(panel)')).filter(
      (file) => !file.endsWith(join('(panel)', 'layout.tsx')),
    );
    expect(nested.map((f) => f.slice(coach.length))).toEqual([
      join('/(panel)/clients/[clientId]/layout.tsx'),
    ]);
    const source = readFileSync(
      join(coach, '(panel)', 'clients', '[clientId]', 'layout.tsx'),
      'utf8',
    );
    expect(source).toContain('<ClientGate clientId={clientId} placement="panel">');
    expect(source).not.toMatch(/<(PanelFrame|FullViewportFrame)>/);
  });

  it('the coach 404 draws the Glass Deck frame itself, under the coach layout and outside the groups', () => {
    expect(readFileSync(join(coach, 'not-found.tsx'), 'utf8')).toContain('<FullViewportFrame>');
  });

  it('has no @chrome slot', () => {
    expect(existsSync(join(coach, '@chrome'))).toBe(false);
  });

  // The boundary around layout children is checked by drawing each layout (layout-boundaries.test.tsx).

  // Under Cache Components (W4, PR C) a page that reads `[param]` through `use(params)` must have its own boundary,
  // its route's `loading.tsx`, or the build fails. With the flags off they are not needed and would change client
  // navigation, so PR B adds none (owner, 2026-12-14): these seven wait for PR C, which empties the list.
  const WAITING_FOR_PR_C = [
    '(panel)/clients/[clientId]/dietary',
    '(panel)/clients/[clientId]/goal/new',
    '(panel)/clients/[clientId]/vitals/new',
    '(viewport)/clients/[clientId]/check-in',
    '(viewport)/clients/[clientId]/check-ins/[checkInId]',
    '(viewport)/clients/[clientId]/plan',
    // The classic plan editor's route (owner, O404), removed with the editor in part 5.
    '(panel)/clients/[clientId]/plan/classic',
  ];

  it('every page that reads its params has a loading.tsx beside it, or is listed as waiting for PR C', () => {
    const readers = pageDirs(coach).filter((dir) =>
      readFileSync(join(coach, dir, 'page.tsx'), 'utf8').includes('use(params)'),
    );
    const missing = readers.filter((dir) => !existsSync(join(coach, dir, 'loading.tsx')));
    // Fail-closed both ways: a new reader without its file fails, and a listed route that gained its file must
    // leave the list.
    expect(sorted(missing)).toEqual(sorted(WAITING_FOR_PR_C));
  });
});
