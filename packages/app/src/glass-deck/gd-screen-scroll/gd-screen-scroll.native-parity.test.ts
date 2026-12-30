import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-screen-scroll';
import type * as Native from './gd-screen-scroll.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html).
it('gd-screen-scroll.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Native.GdScreenScrollFoot>().toEqualTypeOf<Web.GdScreenScrollFoot>();
  expectTypeOf<Parameters<typeof Native.GdScreenScroll>>().toEqualTypeOf<
    Parameters<typeof Web.GdScreenScroll>
  >();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
