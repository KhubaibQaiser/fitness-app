import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ROUTE_MAP } from '../../../packages/app/src/features/shell/route-map';

/**
 * ADR-0028 W4-shell: the `@chrome` slot names each coach route's pattern for the shell. One page per row of the
 * route map, plus the coach 404's catch-all, each naming its own folder's pattern. A route without one would draw
 * the 404's structure (the slot's default), so a missing or extra page fails here.
 */
const slot = fileURLToPath(new URL('../app/(coach)/@chrome', import.meta.url));

const pages = (dir: string, at: string[] = []): { pattern: string; source: string }[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path, [...at, name]);
    return name === 'page.tsx'
      ? [{ pattern: `/${at.join('/')}`, source: readFileSync(path, 'utf8') }]
      : [];
  });

describe('the @chrome slot pages', () => {
  const found = pages(slot);

  it('match the route map one to one, with the 404 catch-all', () => {
    const expected = [...ROUTE_MAP.map(({ pattern }) => pattern), '/[...missing]'];
    expect(found.map(({ pattern }) => pattern).sort()).toEqual(expected.sort());
  });

  it('each name the pattern of their own folder', () => {
    for (const { pattern, source } of found)
      expect(source, pattern).toContain(`<ShellPatternMark pattern="${pattern}" />`);
  });

  it('have a default that draws the 404', () => {
    const fallback = join(slot, 'default.tsx');
    expect(existsSync(fallback)).toBe(true);
    expect(readFileSync(fallback, 'utf8')).toContain(
      '<ShellPatternMark pattern="/[...missing]" />',
    );
  });
});
