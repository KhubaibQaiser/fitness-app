import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// On web Tamagui 3.3.3 adds the solid edge style only for the physical border widths, not the logical inline
// ones (native's fixStyles adds it), so on web a logical edge with no style named draws nothing (F2 review B1).
// One spelling, borderInlineStart/End; the lint rule bans the other.
const ROOTS = ['../../app/src', '.'].map((dir) => fileURLToPath(new URL(dir, import.meta.url)));
const BANNED = /\bborder(Start|End)(Width|Color|Style)\b/;

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : [];
  });

describe('logical borders', () => {
  it('uses borderInlineStart/End, never borderStart/End, in packages/app and packages/ui', () => {
    const offenders = ROOTS.flatMap(sources).filter((file) =>
      BANNED.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('names the edge style wherever a logical edge sets a width', () => {
    const missing = ROOTS.flatMap(sources).flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return (['Start', 'End'] as const)
        .filter(
          (edge) =>
            text.includes(`borderInline${edge}Width`) && !text.includes(`borderInline${edge}Style`),
        )
        .map((edge) => `${file}: borderInline${edge}Width`);
    });
    expect(missing).toEqual([]);
  });
});
