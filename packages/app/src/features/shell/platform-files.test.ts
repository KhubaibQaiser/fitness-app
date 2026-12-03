import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Metro tries every platform name of `.ts` before any `.tsx` name (.ios.ts, .native.ts, .ts, then .ios.tsx,
// …), so a plain `.ts` beside a `.native.tsx` wins on a phone. Jest's native preset tries platforms first and
// resolves the native file, so no render test sees it; only a check of the files does (F5e fix round 4).
describe('platform files in the shell', () => {
  it('puts no plain .ts file beside a platform .tsx file of the same name', () => {
    const files = readdirSync(fileURLToPath(new URL('.', import.meta.url)));
    const shadowed = files.filter((name) => {
      const plain = name.replace(/\.(native|ios|android|web)\.tsx$/, '.ts');
      return plain !== name && files.includes(plain);
    });
    expect(shadowed).toEqual([]);
  });
});
