import { expectTypeOf, it } from 'vitest';
import type * as Web from './clients-order-button';
import type * as Native from './clients-order-button.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('clients-order-button.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
