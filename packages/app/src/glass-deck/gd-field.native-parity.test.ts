import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-field';
import type { GdFieldProps } from './gd-field-types';
import type * as Native from './gd-field.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html). #567: native now reads `unit`, `group` and `onBlur` too.
it('gd-field.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Native.GdField>>().toEqualTypeOf<[GdFieldProps]>();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
