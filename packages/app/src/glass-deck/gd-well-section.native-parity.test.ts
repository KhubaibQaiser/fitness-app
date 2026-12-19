import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-well-section';
import type * as Native from './gd-well-section.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html).
it('gd-well-section.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Native.GdWellSection>>().toEqualTypeOf<
    Parameters<typeof Web.GdWellSection>
  >();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
