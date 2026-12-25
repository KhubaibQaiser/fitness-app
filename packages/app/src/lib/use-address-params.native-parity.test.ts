import { expectTypeOf, it } from 'vitest';
import type * as Web from './use-address-params';
import type * as Native from './use-address-params.native';

it('use-address-params.native exports what the web file does', () => {
  expectTypeOf<typeof Native>().toExtend<typeof Web>();
});
