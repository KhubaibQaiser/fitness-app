import { expectTypeOf, it } from 'vitest';
import type * as Web from './inbox-platform';
import type * as Native from './inbox-platform.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('inbox-platform.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
