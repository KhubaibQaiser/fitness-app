import { expectTypeOf, it } from 'vitest';
import type * as Web from './use-clients-keys';
import type * as Native from './use-clients-keys.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('use-clients-keys.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
