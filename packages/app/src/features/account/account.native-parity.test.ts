import { expectTypeOf, it } from 'vitest';
import type * as ScreenWeb from './account-screen';
import type * as ScreenNative from './account-screen.native';
import type * as AboutWeb from './components/account-about-well/account-about-well';
import type * as AboutNative from './components/account-about-well/account-about-well.native';
import type * as DeviceWeb from './components/account-device-well/account-device-well';
import type * as DeviceNative from './components/account-device-well/account-device-well.native';
import type * as ErrorWeb from './components/account-error-line/account-error-line';
import type * as ErrorNative from './components/account-error-line/account-error-line.native';
import type * as MealWeb from './components/account-meal-well/account-meal-well';
import type * as MealNative from './components/account-meal-well/account-meal-well.native';
import type * as ProfileWeb from './components/account-profile-well/account-profile-well';
import type * as ProfileNative from './components/account-profile-well/account-profile-well.native';
import type * as SecurityWeb from './components/account-security-well/account-security-well';
import type * as SecurityNative from './components/account-security-well/account-security-well.native';
import type * as RowWeb from './components/account-setting-row/account-setting-row';
import type * as RowNative from './components/account-setting-row/account-setting-row.native';
import type * as SheetWeb from './components/account-sign-out-sheet/account-sign-out-sheet';
import type * as SheetNative from './components/account-sign-out-sheet/account-sign-out-sheet.native';
import type * as UnitsWeb from './components/account-units-well/account-units-well';
import type * as UnitsNative from './components/account-units-well/account-units-well.native';
import type * as WhoWeb from './components/account-who/account-who';
import type * as WhoNative from './components/account-who/account-who.native';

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
