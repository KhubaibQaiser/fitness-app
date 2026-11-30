import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Tamagui 3.3.3 gives borderInlineStart/EndWidth a solid edge style on web but not borderStart/EndWidth,
// so those borders vanish on web (F2 review B1). The lint rule bans them too; this guards the source.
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
});
