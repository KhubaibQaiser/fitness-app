import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// Metro resolves `import './x'` to `x.native.ts(x)` on a phone, so a `.native` file that shadows a shared module
// must export everything the shared module does, or every plain-path importer gets `undefined` (#542,
// `useGdGo`). The typecheck resolves `./x` to the web file (#346), so only a check of the files sees it.
const ROOTS = ['app', 'ui', 'platform'].map((pkg) =>
  fileURLToPath(new URL(`../../../../${pkg}/src/`, import.meta.url)),
);

// Known gaps, tracked in #555. Each name is read only by web files or tests, so no phone
// import of it breaks today. Remove an entry as its gap is closed; never add one for a name a phone imports.
const ALLOWED: Record<string, readonly string[]> = {
  'glass-deck/gd-button/components/gd-button-ring/gd-button-ring.native.tsx': [
    'GD_BUTTON_RING_CSS',
  ],
  'features/today-deck/today-motion-style.native.ts': ['transitionCss'],
  'features/today-deck/use-ring-flight.native.ts': ['RING_TEXT_KEYFRAMES'],
  'features/today-deck/use-today-screen.native.ts': ['WAITING'],
  'glass-deck/font-family.native.ts': ['GD_FONT_STACK'],
};

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => !name.includes('node_modules'))
    .map((name) => `${dir}${name}`);

const nativeFiles = (dir: string): string[] =>
  sourceFiles(dir).filter((name) => /\.native\.tsx?$/.test(name));

// Metro tries every platform name of `.ts` before any `.tsx` name (.ios.ts, .native.ts, .ts, then .ios.tsx,
// …), so a plain `.ts` beside a `.native.tsx` wins on a phone. Jest's native preset tries platforms first and
// resolves the native file, so no render test sees it; only a check of the files does (F5e fix round 4).
describe('platform files', () => {
  it('puts no plain .ts file beside a platform .tsx file of the same name', () => {
    const shadowed = ROOTS.flatMap((root) =>
      sourceFiles(root).filter((name) => {
        const plain = name.replace(/\.(native|ios|android|web)\.tsx$/, '.ts');
        return plain !== name && existsSync(plain);
      }),
    );
    expect(shadowed).toEqual([]);
  });
});

const hasModifier = (node: ts.Node, kind: ts.SyntaxKind) =>
  ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === kind);

// Names a module exports at run time (types and interfaces vanish at build).
const valueExports = (file: string): Set<string> => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const names = new Set<string>();
  for (const node of source.statements) {
    if (ts.isExportDeclaration(node)) {
      if (!node.exportClause || !ts.isNamedExports(node.exportClause)) {
        throw new Error(`${file}: \`export *\` is not supported by this check`);
      }
      if (node.isTypeOnly) continue;
      for (const el of node.exportClause.elements) if (!el.isTypeOnly) names.add(el.name.text);
    } else if (ts.isExportAssignment(node)) {
      names.add('default');
    } else if (hasModifier(node, ts.SyntaxKind.ExportKeyword)) {
      if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) continue;
      const isDefault = hasModifier(node, ts.SyntaxKind.DefaultKeyword);
      if (isDefault) names.add('default');
      else if (ts.isVariableStatement(node)) {
        for (const d of node.declarationList.declarations) {
          if (!ts.isIdentifier(d.name))
            throw new Error(`${file}: destructured export is not supported`);
          names.add(d.name.text);
        }
      } else if (
        (ts.isFunctionDeclaration(node) ||
          ts.isClassDeclaration(node) ||
          ts.isEnumDeclaration(node)) &&
        node.name
      ) {
        names.add(node.name.text);
      }
    }
  }
  return names;
};

describe('a .native file that shadows a shared module', () => {
  it('exports every runtime value of that module', () => {
    const missing: string[] = [];
    for (const root of ROOTS) {
      for (const native of nativeFiles(root)) {
        const base = native.replace(/\.native\.tsx?$/, '');
        const shared = [`${base}.ts`, `${base}.tsx`].find((f) => existsSync(f));
        if (!shared) continue;
        const own = valueExports(native);
        const allowed = ALLOWED[native.slice(root.length)] ?? [];
        for (const name of valueExports(shared)) {
          if (!own.has(name) && !allowed.includes(name))
            missing.push(`${native.slice(root.length)}: ${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
