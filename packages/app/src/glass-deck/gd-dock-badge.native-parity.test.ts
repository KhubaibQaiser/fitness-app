import { expectTypeOf, it } from 'vitest';
import type * as Web from './gd-dock-badge';
import type * as Native from './gd-dock-badge.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html). The component's result differs on purpose (an animated view), so
// the exports and the props are compared.
it('gd-dock-badge.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Native.GdDockBadge>>().toEqualTypeOf<
    Parameters<typeof Web.GdDockBadge>
  >();
});
