import { expectTypeOf, it } from 'vitest';
import type * as Web from './not-found-deck-screen';
import type * as Native from './not-found-deck-screen.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('not-found-deck-screen.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
