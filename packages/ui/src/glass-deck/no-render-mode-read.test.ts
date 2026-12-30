import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALLOWLIST } from './no-render-mode-read.allowlist';
import { BASELINE, BASELINE_TOTAL } from './no-render-mode-read.baseline';

/**
 * ADR-0028 Decision 5.3, repo-wide: no web file reads the theme mode in JavaScript while drawing, so a Suspense
 * boundary that hydrates after the theme flips matches the static HTML. Colour comes from `--gd-*` variables
 * keyed on `html.t_dark`. Native files (`*.native.*`, `*.ios.*`, `*.android.*`) keep the hooks: native has no
 * hydration. Tests, `e2e` and `apps/mobile` are not scanned.
 *
 * It lives in @gymos/ui because CI already runs this package's tests; `turbo.json` lists every scanned folder as
 * an input of `@gymos/ui#test`, so a change anywhere in them re-runs it instead of replaying a cached pass.
 *
 * Files in the allowlist are skipped. Files in the baseline (temporary, see its header) may not read more, or
 * fewer, than listed. Every other web file must read nothing.
 */
const root = join(import.meta.dirname, '../../../..');
const SKIP_DIRS = new Set(['node_modules', '.next', 'e2e', 'dist', 'coverage']);
const WEB_FILE = /\.tsx?$/;
const NOT_WEB = /\.(native|ios|android|test|spec)\.|\.d\.ts$/;
// The glass-deck folders pass `mode` into pure colour functions that native calls; their hooks are still banned.
const TABLES_ALLOWED_IN = ['packages/ui/src/glass-deck/', 'packages/app/src/glass-deck/'];

const PRIMITIVES = [
  'useThemeName',
  'useThemeMode',
  'useGlassDeckMode',
  'useGlassMode',
  'useColorScheme',
  'useTheme',
];
/** A call of one of `names`: the primitives (Tamagui `useTheme()` carries every `.val` read) and the wrappers. */
const hookCall = (names: readonly string[]) =>
  new RegExp(`(?<!function\\s)\\b(?:${names.join('|')})\\s*\\(`, 'g');
/** The mode written into an attribute or class the stylesheets select on. */
const MODE_ATTRIBUTE = [
  /\bdata-[a-z-]*mode(?:=\{|=`|['"]\s*:)/g,
  /\bdata-gd-[a-z-]+=\{[^}]*\b(?:mode|theme)\b/g,
  /\bdata-gd-(?:nav|seg|button-ring)=\$\{/g,
  /\bgd(?:Row|Nav|Seg|ButtonRing):\s*mode\b/g,
  /\bclassName=\{?`[^`]*\$\{[^}]*\b(?:mode|theme)\b/g,
];
/** A colour table indexed by anything: in a web file there is no mode to index by while drawing. */
const MODE_TABLE =
  /\b(?:GLASS_DECK_COLORS|GLASS_TINTS|KIND_LIGHT_PCM|GLASS_DECK_SHADOWS|GLASS_LENS_FILL|GLASS_DECK_STRENGTH|GLASS_SOLID|GD_LIGHT_SWEEP)\[/g;

const count = (text: string, re: RegExp) => text.match(re)?.length ?? 0;

/** Comments dropped, so a doc line that names a hook is not a read. (A `//` inside a string is kept: `://`.) */
const stripComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');

/** How many times `text` reads the theme mode (the table form only when `tables` is true). */
export const countModeReads = (
  text: string,
  tables = true,
  hooks: readonly string[] = PRIMITIVES,
): number => {
  const code = stripComments(text);
  const forms = [hookCall(hooks), ...MODE_ATTRIBUTE, ...(tables ? [MODE_TABLE] : [])];
  return forms.reduce((total, re) => total + count(code, re), 0);
};

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : walk(path);
    return WEB_FILE.test(entry.name) && !NOT_WEB.test(entry.name) ? [path] : [];
  });

const scanRoots = [
  ...readdirSync(join(root, 'packages')).map((p) => join(root, 'packages', p, 'src')),
  join(root, 'apps/web'),
].filter((dir) => existsSync(dir));
const files = scanRoots.flatMap(walk);

/**
 * A hook exported from a file that reads the mode (a baseline or allowlist file) hides that read from its callers,
 * so its name counts as a read too: a new component calling `useAvatarColors()` fails like one calling
 * `useThemeName()`. Derived from the lists, so converting a file removes its hooks from the ban.
 */
const wrapperHooks = [
  ...new Set(
    Object.keys(BASELINE).flatMap(
      (path) =>
        readFileSync(join(root, path), 'utf8').match(
          /(?<=export (?:const|function) )use[A-Za-z0-9]+/g,
        ) ?? [],
    ),
  ),
];
const hooks = [...new Set([...PRIMITIVES, ...wrapperHooks])];

const measured = new Map(
  files.map((file) => {
    const path = relative(root, file);
    const tables = !TABLES_ALLOWED_IN.some((dir) => path.startsWith(dir));
    return [path, countModeReads(readFileSync(file, 'utf8'), tables, hooks)] as const;
  }),
);

describe('the detector', () => {
  it.each([
    ['useThemeName().startsWith("dark")', 1],
    ['const { mode } = useThemeMode();', 1],
    ['const m = useGlassDeckMode(); const n = useGlassMode();', 2],
    ['const s = useColorScheme();', 1],
    ['const t = useTheme(); const c = t.primary?.val;', 1],
    ['<View data-glass-mode={mode} />', 1],
    ["const p = { 'data-glass-mode': mode };", 1],
    ['<View data-gd-nav={mode} />', 1],
    ['<View className={`gd-auth gd-auth-${mode}`} />', 1],
    ['const c = GLASS_DECK_COLORS[m.theme]; const s = GLASS_TINTS[mode].g1;', 2],
    ['const c = KIND_LIGHT_PCM[mode][k]; const h = GLASS_DECK_SHADOWS[mode].shadow;', 2],
    ['const { bg } = useAvatarColors(id);', 1],
  ])('counts a read: %s', (text, reads) => {
    expect(countModeReads(text, true, [...PRIMITIVES, 'useAvatarColors'])).toBe(reads);
  });
  it.each([
    ['import { useThemeMode, useGlassDeckMode } from "@gymos/ui";'],
    ['export { useGlassDeckMode } from "./use-glass-deck-mode";'],
    ['// useThemeName() would read it here\n/* useGlassMode() */'],
    ['const w = tokens.size.$4.val + sizes.gap.val;'],
    ['const css = `[data-glass-mode="${mode}"]{color:red}`;'],
    ['export function useAvatarColors(key) {}'],
    ['const c = GLASS_DECK_COLORS; const keys = Object.keys(GLASS_TINTS);'],
  ])('does not count: %s', (text) => {
    expect(countModeReads(text, true, [...PRIMITIVES, 'useAvatarColors'])).toBe(0);
  });
});

describe('every web file in packages/*/src and apps/web', () => {
  it('finds the web sources', () => {
    expect(measured.size).toBeGreaterThan(400);
    expect(
      measured.has('packages/ui/src/glass-deck/glass-surface-base/glass-surface-base.tsx'),
    ).toBe(true);
    expect(measured.has('packages/platform/src/blur-look.ts')).toBe(true);
    expect([...measured.keys()].some((p) => p.startsWith('apps/web/app/'))).toBe(true);
  });

  it('keeps the allowlist and the baseline honest', () => {
    const problems = [
      ...Object.keys(ALLOWLIST)
        .filter((p) => !measured.has(p))
        .map((p) => `allowlist: no such web file ${p}`),
      ...Object.entries(ALLOWLIST)
        .filter(([, why]) => why.trim() === '')
        .map(([p]) => `allowlist: ${p} has no reason`),
      ...Object.keys(ALLOWLIST)
        .filter((p) => measured.get(p) === 0)
        .map((p) => `allowlist: ${p} no longer reads the mode`),
      ...Object.keys(BASELINE)
        .filter((p) => !measured.has(p))
        .map((p) => `baseline: no such web file ${p}`),
      ...Object.keys(BASELINE)
        .filter((p) => p in ALLOWLIST)
        .map((p) => `baseline: ${p} is also allowlisted`),
    ];
    expect(problems).toEqual([]);
  });

  it('reads the theme mode only where the lists say', () => {
    const problems = [...measured]
      .filter(([path]) => !(path in ALLOWLIST))
      .flatMap(([path, reads]) => {
        const allowed = BASELINE[path] ?? 0;
        if (reads > allowed)
          return [
            `${path}: ${reads} read(s) of the theme mode while drawing, ${allowed} allowed. Colour comes from --gd-* variables (ADR-0028 Decision 5.3).`,
          ];
        if (reads < allowed)
          return [
            `${path}: ${reads} read(s) left, baseline says ${allowed}. Lower the baseline to ${reads}.`,
          ];
        return [];
      });
    expect(problems).toEqual([]);
  });

  it('pins the baseline total and prints it', () => {
    const reads = Object.values(BASELINE).reduce((sum, n) => sum + n, 0);
    const total = { files: Object.keys(BASELINE).length, reads };
    // Written to stdout so the default reporter (and turbo's cached replay) shows it. ADR-0028 step 2 batches
    // can only shrink it; it must be 0 before Decision 5.4.
    process.stdout.write(`theme-mode read baseline: ${total.files} files, ${total.reads} reads\n`);
    expect(total).toEqual(BASELINE_TOTAL);
  });
});
