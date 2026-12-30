import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Themed icons (`@tamagui/helpers-icon`) look a colour up by its theme key; a `$`-prefixed key resolves to
// nothing on web, so the icon draws no stroke. F5b's screenshots caught every kit icon missing that way.

/** The icon names a file imports from the icon modules. */
const iconsIn = (source: string): string[] =>
  [
    ...source.matchAll(
      /import\s*\{([^}]*)\}\s*from\s*'(?:(?:\.\.\/)+icons|(?:\.\/|(?:\.\.\/)+)form-icons)'/g,
    ),
  ].flatMap((match) =>
    (match[1] ?? '')
      .split(',')
      .map(
        (name) =>
          name
            .trim()
            .split(/\s+as\s+/)
            .pop() ?? '',
      )
      .filter((name) => /^[A-Z]/.test(name)),
  );

/** Every `<Icon … color="$…">`, wherever `color` sits in the element and across lines. */
const dollarIconColours = (source: string): string[] => {
  const names = iconsIn(source);
  if (names.length === 0) return [];
  const element = new RegExp(`<(${names.join('|')})\\b[^>]*?\\bcolor=["'{]\\$`, 'gs');
  return [...source.matchAll(element)].map((match) => match[0].replace(/\s+/g, ' '));
};

describe('kit icons name their colour by theme key', () => {
  it.each(['../icons', '../../../icons', './form-icons', '../../form-icons'])(
    'catches a $ colour anywhere in an icon element imported from %s',
    (specifier) => {
      const source = `import { X } from '${specifier}';
const a = <X
  color="$fgPrimary"
  size={18}
/>;`;
      expect(dollarIconColours(source)).toHaveLength(1);
      expect(dollarIconColours(source.replace('$fgPrimary', 'fgPrimary'))).toEqual([]);
    },
  );

  it('never pass a $-prefixed colour to an icon', () => {
    const dir = new URL('.', import.meta.url);
    const calendarFiles = readdirSync(new URL('calendar-panel/', dir), {
      recursive: true,
      encoding: 'utf8',
    }).map((name) => `calendar-panel/${name}`);
    const offenders = [...readdirSync(dir), ...calendarFiles]
      .filter((name) => name.endsWith('.tsx'))
      .flatMap((name) =>
        dollarIconColours(readFileSync(new URL(name, dir), 'utf8')).map((hit) => `${name}: ${hit}`),
      );
    expect(offenders).toEqual([]);
  });
});
