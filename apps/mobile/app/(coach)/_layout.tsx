import { usePathname } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';
import { useTheme } from 'tamagui';
import { GateGuard } from '@gymos/app/features/shell/gate-guard';
import { PRIMARY_NAV } from '@gymos/app/features/shell/primary-nav';
import { getAppRouteChromePolicy } from '@gymos/app/features/shell/route-chrome-policy';
import { PathnameProvider } from '@gymos/platform';

// Labels are 12 px, 11 px on the iOS 26 capsule; the selected one is 600 (F6 requirement 8).
const size = Platform.OS === 'ios' && Number(Platform.Version) >= 26 ? 11 : 12;
const LABEL_STYLE = {
  default: { fontSize: size, fontWeight: '500' },
  selected: { fontSize: size, fontWeight: '600' },
} as const;

// The selected icon is the filled symbol where one exists. The names are checked by the nav config
// test; the router types them as literal unions.
const TRIGGERS = PRIMARY_NAV.map(({ stack, label, sf, md }) => (
  <NativeTabs.Trigger key={stack} name={stack}>
    <NativeTabs.Trigger.Icon sf={sf as never} md={md as never} />
    <NativeTabs.Trigger.Label>{label}</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
));

/**
 * Native tabs over one native stack per tab (F6 requirement 4, owner's answers Q22 to Q25): the system's
 * own selection; Material's indicator in the wash token; the iPad's system sidebar; no search tab; the
 * iOS 26 capsule never minimises; the bar hides on task screens only. Android's system Back from another
 * tab's root returns to Today. The B4 façade feeds shared chrome Expo Router's pathname (requirement 7).
 */
export default function CoachLayout() {
  const pathname = usePathname();
  const wash: unknown = useTheme().actionWash?.val;
  if (typeof wash !== 'string')
    throw new Error('The theme has no actionWash for the tab indicator');
  return (
    <PathnameProvider pathname={pathname}>
      <GateGuard>
        <NativeTabs
          hidden={!getAppRouteChromePolicy(pathname).allowMobileTabBar}
          minimizeBehavior="never"
          sidebarAdaptable
          backBehavior="initialRoute"
          indicatorColor={wash}
          labelStyle={LABEL_STYLE}
        >
          {TRIGGERS}
        </NativeTabs>
      </GateGuard>
    </PathnameProvider>
  );
}
