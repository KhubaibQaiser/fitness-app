import { usePathname } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { StyleSheet, View } from 'react-native';
import { COACH_TABS } from '@gymos/app/features/shell/coach-shell';
import { GestureRoot } from '@gymos/app/features/shell/gesture-root';
import { GlassProvider, GlassTarget, PathnameProvider } from '@gymos/platform';
import { GlassDeckSky } from '@gymos/ui';
import { CoachDock } from '../../src/coach-shell/coach-dock';

// One tab per dock item, each its own native stack. The system bar never shows: the dock is the tab bar. Neither
// the tab controller (UIKit's system background by default) nor a tab paints a background, so the shell's sky
// shows behind Today and below the old screens' panel.
const CLEAR = { backgroundColor: 'transparent' } as const;
const HOST = { nativeContainerStyle: CLEAR } as const;
const TRIGGERS = COACH_TABS.map(({ stack }) => (
  <NativeTabs.Trigger key={stack} name={stack} contentStyle={CLEAR} />
));

/**
 * The Glass Deck shell on iPhone (ADR-0022, shared 9.3 and 9.33 "On native", O409, O419): Apple's tab controller
 * (`NativeTabs`) with its bar hidden, so each tab keeps its own stack, push, edge swipe and task sheets; one sky,
 * one glass provider and one Gesture Handler root under it; and the app's dock, mounted once, over it. A dock
 * switch is the system's instant cut and the dock's thumb slides (O419). Screens not rebuilt yet stand on the
 * canvas panel above the dock (each stack's layout); task screens are form sheets and cover it. Back from another
 * tab's root returns to Today. The B4 façade feeds shared chrome Expo Router's pathname.
 */
export default function CoachLayout() {
  const pathname = usePathname();
  return (
    <PathnameProvider pathname={pathname}>
      <GestureRoot>
        <GlassProvider>
          <View style={styles.fill}>
            <GlassTarget style={StyleSheet.absoluteFill}>
              <GlassDeckSky />
            </GlassTarget>
            <NativeTabs
              hidden
              disableHiddenAnimation
              backBehavior="initialRoute"
              unstable_nativeProps={HOST}
            >
              {TRIGGERS}
            </NativeTabs>
            <CoachDock />
          </View>
        </GlassProvider>
      </GestureRoot>
    </PathnameProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, overflow: 'hidden' } });
