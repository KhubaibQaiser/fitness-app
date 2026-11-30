import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Themed icons (`@tamagui/helpers-icon`) look a colour up by its theme key; a `$`-prefixed key resolves to
// nothing on web, so the icon draws no stroke. F5b's screenshots caught every kit icon missing that way.
describe('kit icons name their colour by theme key', () => {
  it('never pass a $-prefixed colour to an icon', () => {
    const dir = new URL('.', import.meta.url);
    const offenders = readdirSync(dir)
      .filter((name) => name.endsWith('.tsx'))
      .flatMap((name) =>
        readFileSync(new URL(name, dir), 'utf8')
          .split('\n')
          .filter((line) => /<[A-Z]\w*\s+size=\{[^}]+\}\s+color="\$/.test(line))
          .map((line) => `${name}: ${line.trim()}`),
      );
    expect(offenders).toEqual([]);
  });
});
