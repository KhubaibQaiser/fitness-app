import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-icon-button';
import type * as Native from './gd-icon-button.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers and take every
// prop the web one does (https://vitest.dev/api/expect-typeof.html). Native adds the optional `flat` (9.41).
it('gd-icon-button.native exports what the web file does and takes its props', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Web.GdIconButton>[0]>().toExtend<
    Parameters<typeof Native.GdIconButton>[0]
  >();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
