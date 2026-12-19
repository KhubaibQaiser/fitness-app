import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-accordion';
import type * as Native from './gd-accordion.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers, with the same
// props (https://vitest.dev/api/expect-typeof.html).
it('gd-accordion.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Native.GdAccordionItem>().toEqualTypeOf<Web.GdAccordionItem>();
  expectTypeOf<Parameters<typeof Native.GdAccordion>>().toEqualTypeOf<
    Parameters<typeof Web.GdAccordion>
  >();
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
