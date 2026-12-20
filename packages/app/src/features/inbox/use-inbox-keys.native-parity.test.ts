import { expectTypeOf, it } from 'vitest';
import type * as Web from './use-inbox-keys';
import type * as Native from './use-inbox-keys.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('use-inbox-keys.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
