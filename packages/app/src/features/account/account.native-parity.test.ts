import { expectTypeOf, it } from 'vitest';
import type * as AboutWeb from './account-about-well';
import type * as AboutNative from './account-about-well.native';
import type * as DeviceWeb from './account-device-well';
import type * as DeviceNative from './account-device-well.native';
import type * as ErrorWeb from './account-error-line';
import type * as ErrorNative from './account-error-line.native';
import type * as MealWeb from './account-meal-well';
import type * as MealNative from './account-meal-well.native';
import type * as ProfileWeb from './account-profile-well';
import type * as ProfileNative from './account-profile-well.native';
import type * as ScreenWeb from './account-screen';
import type * as ScreenNative from './account-screen.native';
import type * as SecurityWeb from './account-security-well';
import type * as SecurityNative from './account-security-well.native';
import type * as RowWeb from './account-setting-row';
import type * as RowNative from './account-setting-row.native';
import type * as SheetWeb from './account-sign-out-sheet';
import type * as SheetNative from './account-sign-out-sheet.native';
import type * as UnitsWeb from './account-units-well';
import type * as UnitsNative from './account-units-well.native';
import type * as WhoWeb from './account-who';
import type * as WhoNative from './account-who.native';

// A `.native` file replaces its web file on the phone, so it must export all the web file offers
// (https://vitest.dev/api/expect-typeof.html).
it('each Account .native file exports what its web file does', () => {
  expectTypeOf<typeof AboutNative>().toExtend<typeof AboutWeb>();
  expectTypeOf<typeof DeviceNative>().toExtend<typeof DeviceWeb>();
  expectTypeOf<typeof ErrorNative>().toExtend<typeof ErrorWeb>();
  expectTypeOf<typeof MealNative>().toExtend<typeof MealWeb>();
  expectTypeOf<typeof ProfileNative>().toExtend<typeof ProfileWeb>();
  expectTypeOf<typeof ScreenNative>().toExtend<typeof ScreenWeb>();
  expectTypeOf<typeof SecurityNative>().toExtend<typeof SecurityWeb>();
  expectTypeOf<typeof RowNative>().toExtend<typeof RowWeb>();
  expectTypeOf<typeof SheetNative>().toExtend<typeof SheetWeb>();
  expectTypeOf<typeof UnitsNative>().toExtend<typeof UnitsWeb>();
  expectTypeOf<typeof WhoNative>().toExtend<typeof WhoWeb>();
});
