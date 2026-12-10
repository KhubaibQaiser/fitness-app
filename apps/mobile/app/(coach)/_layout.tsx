import { usePathname } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';
import { isClientHubPath } from '@gymos/app/features/client-detail/client-hub-tabs';
import { GateGuard } from '@gymos/app/features/shell/gate-guard';
import { PRIMARY_NAV } from '@gymos/app/features/shell/primary-nav';
import { getAppRouteChromePolicy } from '@gymos/app/features/shell/route-chrome-policy';
import { PathnameProvider } from '@gymos/platform';
import { useTabBarColors } from '../../src/navigation-theme/use-tab-bar-colors';
import { boldSymbols, outlineSymbols } from '../../src/tab-symbols';

// Labels are 12 px, 11 px on the iOS 26 capsule; the selected one is 600 (F6 requirement 8).
const size = Platform.OS === 'ios' && Number(Platform.Version) >= 26 ? 11 : 12;
const LABEL_STYLE = {
  default: { fontSize: size, fontWeight: '500' },
  selected: { fontSize: size, fontWeight: '600' },
} as const;

// iOS: the filled SF Symbol when selected. Android: the outline, bolder when selected.
const TRIGGERS = PRIMARY_NAV.map(({ stack, label, sf, md }) => (
  <NativeTabs.Trigger key={stack} name={stack}>
    <NativeTabs.Trigger.Icon
      sf={sf as never}
      src={{
        default: <NativeTabs.Trigger.VectorIcon family={outlineSymbols} name={md} />,
        selected: <NativeTabs.Trigger.VectorIcon family={boldSymbols} name={md} />,
      }}
    />
    <NativeTabs.Trigger.Label>{label}</NativeTabs.Trigger.Label>
  </NativeTabs.Trigger>
));

/**
 * Native tabs over one native stack per tab (F6 requirement 4, owner's answers Q22 to Q25): the system's
 * own selection; Material's indicator in the wash token; the iPad's system sidebar; no search tab; the
 * iOS 26 capsule never minimises; the bar hides on task screens only, and before iOS 26 it keeps the
 * system's opaque background instead of turning clear at the scroll edge. Android's system Back from
 * another tab's root returns to Today. The B4 façade feeds shared chrome Expo Router's pathname.
 */
export default function CoachLayout() {
  const pathname = usePathname();
  const { wash, ink } = useTabBarColors();
  const policy = getAppRouteChromePolicy(pathname);
  return (
    <PathnameProvider pathname={pathname}>
      <GateGuard>
        <NativeTabs
          // A Glass Deck screen (Today) owns the viewport and draws its own dock (O210).
          // ponytail: Clients, the client page, the Inbox, Tools and Account are Glass Deck on the web only; their
          // native screens are later pull requests (S03, S04, S12, S10, S11), and until then they keep this tab bar.
          // Drop each exception with its screen.
          hidden={
            !policy.allowMobileTabBar ||
            (policy.fullViewport &&
              pathname !== '/clients' &&
              pathname !== '/notifications' &&
              pathname !== '/tools' &&
              pathname !== '/settings' &&
              !isClientHubPath(pathname))
          }
          // The bar hides only once the path has changed; animated, it stood beside Today's dock for the
          // length of the slide and Today was laid out above it, then jumped.
          disableHiddenAnimation
          minimizeBehavior="never"
          disableTransparentOnScrollEdge
          sidebarAdaptable
          backBehavior="initialRoute"
          indicatorColor={wash}
          // iOS only: on Android the same prop would also recolour the icon inside the wash pill.
          {...(Platform.OS === 'ios' ? { tintColor: ink } : {})}
          labelStyle={LABEL_STYLE}
        >
          {TRIGGERS}
        </NativeTabs>
      </GateGuard>
    </PathnameProvider>
  );
}
