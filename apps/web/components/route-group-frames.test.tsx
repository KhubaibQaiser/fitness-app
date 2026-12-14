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

const layouts = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return layouts(path);
    return name === 'layout.tsx' ? [path] : [];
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

  it('each group layout draws its frame', () => {
    expect(readFileSync(join(coach, '(viewport)', 'layout.tsx'), 'utf8')).toContain(
      '<FullViewportFrame>{children}</FullViewportFrame>',
    );
    expect(readFileSync(join(coach, '(panel)', 'layout.tsx'), 'utf8')).toContain(
      '<PanelFrame>{children}</PanelFrame>',
    );
  });

  it('the coach 404 draws the Glass Deck frame itself, under the coach layout and outside the groups', () => {
    expect(readFileSync(join(coach, 'not-found.tsx'), 'utf8')).toContain('<FullViewportFrame>');
  });

  it('has no @chrome slot', () => {
    expect(existsSync(join(coach, '@chrome'))).toBe(false);
  });

  it('no coach layout wraps its children in Suspense (only URL leaves get a boundary)', () => {
    for (const path of layouts(coach)) {
      const source = readFileSync(path, 'utf8');
      expect(source, path).not.toMatch(/<Suspense[^>]*>\s*\{children\}/);
      expect(source, path).not.toMatch(/<Suspense[^>]*>\s*<[A-Za-z]+[^>]*>\s*\{children\}/);
    }
  });
});
