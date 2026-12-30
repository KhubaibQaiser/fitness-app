import { expectTypeOf, it } from 'vitest';
import type * as Web from './clients-web-style';
import type * as Native from './clients-web-style.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html). The component renders nothing on native, so its result
// differs on purpose (`null`, not an element): the exports and the props are compared instead.
it('clients-web-style.native exports what the web file does', () => {
  expectTypeOf<keyof typeof Native>().toEqualTypeOf<keyof typeof Web>();
  expectTypeOf<Parameters<typeof Native.ClientsWebStyle>>().toEqualTypeOf<
    Parameters<typeof Web.ClientsWebStyle>
  >();
});
