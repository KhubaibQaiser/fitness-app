import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { legacyAliases } from './legacy-aliases';

// The brand's fill (action.bg and its hover and pressed steps) is under 3:1 on light surfaces for a pale brand
// such as Sunflower (1.50:1), so text and icons take the text-safe tones instead (rulings: "F1c fixes them").
const FILL = new Set<string>(['actionBg', 'actionBgHover', 'actionBgPressed']);
for (const [name, key] of Object.entries(legacyAliases)) if (FILL.has(key)) FILL.add(name);

// Names that carry a text or icon colour: `color` (Tamagui, React Native and icon props) and variables such as
// `iconColor`. Fill, border and stroke colours are graphics with their own rules, so they are not checked.
const COLOUR_NAME = /^(color|\w*Color)$/;
const GRAPHIC_NAME = /^(background|border|shadow|outline|stroke|fill|track)/i;

/** Fill keys an expression can produce: string literals (with Tamagui's `hover:` forms), `theme.primary`, and
 * same-file constants it names, followed to their initialisers. */
const fillKeysIn = (
  node: ts.Node,
  consts: Map<string, ts.Expression>,
  seen = new Set<string>(),
) => {
  const hits: string[] = [];
  const visit = (n: ts.Node): void => {
    // A ternary yields only its branches; its condition (`tone === 'primary'`) names a tone, not a colour.
    if (ts.isConditionalExpression(n)) {
      visit(n.whenTrue);
      visit(n.whenFalse);
      return;
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))
      for (const word of n.text.split(/\s+/)) {
        const key = word.replace(/^\w+:/, '').replace(/^\$/, '');
        if (FILL.has(key)) hits.push(key);
      }
    else if (ts.isPropertyAccessExpression(n) && FILL.has(n.name.text)) hits.push(n.name.text);
    else if (ts.isIdentifier(n) && consts.has(n.text) && !seen.has(n.text)) {
      seen.add(n.text);
      const init = consts.get(n.text);
      if (init) hits.push(...fillKeysIn(init, consts, seen));
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return hits;
};

/** `line: what` for each text or icon colour in `source` that resolves to the brand fill. */
const fillTextColours = (source: string, file = 'inline.tsx') => {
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
  return checks
    .filter(([, name]) => COLOUR_NAME.test(name) && !GRAPHIC_NAME.test(name))
    .flatMap(([at, name, value]) => {
      const hits = fillKeysIn(value, consts);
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
  });
});
