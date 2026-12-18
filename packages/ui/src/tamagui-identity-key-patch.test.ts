import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

/**
 * patches/@tamagui__web@3.3.3.patch (ADR-0028 W4): `objectIdentityKey` tags objects with a counter, not
 * Math.random(), so Next 16's prerender accepts Tamagui's styled-context Providers (Popover, Dialog). Checked on
 * every built file the runtimes load, through the installed package (the one `tamagui` resolves).
 */
const fromTamagui = createRequire(createRequire(import.meta.url).resolve('tamagui/package.json'));
const webDir = dirname(fromTamagui.resolve('@tamagui/web/package.json'));
const BUILDS = [
  'dist/esm/helpers/objectIdentityKey.mjs',
  'dist/esm/helpers/objectIdentityKey.native.js',
  'dist/cjs/helpers/objectIdentityKey.cjs',
  'dist/cjs/helpers/objectIdentityKey.native.js',
  'dist/cjs/helpers/objectIdentityKey.native.cjs',
];

const copyDirs: string[] = [];
type KeyFn = (obj: object) => string;
const load = async (file: string): Promise<KeyFn> => {
  const path = join(webDir, file);
  if (file.startsWith('dist/esm'))
    return ((await import(pathToFileURL(path).href)) as { objectIdentityKey: KeyFn })
      .objectIdentityKey;
  // dist/cjs: CommonJS. The package says "type": "module", so Node won't load the .native.js one as CommonJS
  // (Metro bundles it); load a byte-identical copy named .cjs instead.
  const dir = mkdtempSync(join(tmpdir(), 'tamagui-key-'));
  copyDirs.push(dir);
  const copy = join(dir, 'objectIdentityKey.cjs');
  copyFileSync(path, copy);
  return (fromTamagui(copy) as { objectIdentityKey: KeyFn }).objectIdentityKey;
};

afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  for (const dir of copyDirs) rmSync(dir, { recursive: true });
});

describe.each(BUILDS)('patched objectIdentityKey in %s', (file) => {
  it('gives one object the same key, two objects different keys, and never calls Math.random', async () => {
    const key = await load(file);
    const random = vi.spyOn(Math, 'random');
    const a = { x: 1 };
    const b = { x: 1 };
    const fn = () => undefined;
    expect(key({ v: a, f: fn })).toBe(key({ v: a, f: fn }));
    expect(key({ v: a })).not.toBe(key({ v: b }));
    expect(key({ f: fn })).not.toBe(key({ f: () => undefined }));
    expect(random).not.toHaveBeenCalled();
  });

  it('keys primitives by type and value, as before', async () => {
    const key = await load(file);
    expect(key({ size: 'md', open: true, n: 0, none: null, gone: undefined })).toBe(
      'sizestringmdopenbooleantruennumber0noneobjectnullgoneundefinedundefined',
    );
  });
});
