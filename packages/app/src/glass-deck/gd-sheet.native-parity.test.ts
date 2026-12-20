import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-sheet';
import type * as Native from './gd-sheet.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html).
it('gd-sheet.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Native.GdSheet>>().toEqualTypeOf<Parameters<typeof Web.GdSheet>>();
});
