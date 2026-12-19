import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-slider';
import type * as Native from './gd-slider.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html).
it('gd-slider.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Native.GdSliderProps>().toEqualTypeOf<Web.GdSliderProps>();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
