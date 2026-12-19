import { usePathname } from 'expo-router';
import {
  TabList,
  Tabs,
  TabSlot,
  TabTrigger,
  type TabsDescriptor,
  type TabsSlotRenderOptions,
} from 'expo-router/ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { COACH_TABS, coachTabStack, onCanvasPanel } from '@gymos/app/features/shell/coach-shell';
import { GestureRoot } from '@gymos/app/features/shell/gesture-root';
import { GlassProvider, GlassTarget, PathnameProvider } from '@gymos/platform';
import { GlassDeckSky } from '@gymos/ui';
import { CoachDock } from '../../src/coach-shell/coach-dock';
import { CoachTabScreen } from '../../src/coach-shell/coach-tab-screen';

// The dock is the tab bar; the headless list only declares the five tabs and their stacks.
const TRIGGERS = COACH_TABS.map(({ stack, href }) => (
  <TabTrigger key={stack} name={stack} href={href} />
));

/**
 * The Glass Deck shell on iPhone (ADR-0022, shared 9.3 and 9.33 "On native", O409): Expo Router's headless tabs
 * over one native stack per dock item, so each tab keeps its own push, back and edge swipe; one sky, one glass
 * provider and one Gesture Handler root under them; and the app's dock, mounted once, in place of the system tab
 * bar. A dock switch crossfades the tabs. Screens not rebuilt yet stand on the canvas panel above the dock; task
 * screens are form sheets and cover it. Back from another tab's root returns to Today. The B4 façade feeds shared
 * chrome Expo Router's pathname.
 */
export default function CoachLayout() {
  const pathname = usePathname();
  // The tab the shell opens on stands at once; every later arrival crossfades.
  const [first] = useState(() => coachTabStack(pathname));
  const renderTab = (descriptor: TabsDescriptor, { isFocused, loaded }: TabsSlotRenderOptions) =>
    // Lazy as the default slot: a tab mounts when it is first opened.
    !loaded && !isFocused ? null : (
      <CoachTabScreen
        key={descriptor.route.key}
        focused={isFocused}
        appear={descriptor.route.name !== first}
        panel={onCanvasPanel(descriptor.route.name)}
      >
        {descriptor.render()}
      </CoachTabScreen>
    );
  return (
    <PathnameProvider pathname={pathname}>
      <GestureRoot>
        <GlassProvider>
          <View style={styles.fill}>
            <GlassTarget style={StyleSheet.absoluteFill}>
              <GlassDeckSky />
            </GlassTarget>
            <Tabs style={styles.fill} options={{ backBehavior: 'initialRoute' }}>
              <TabSlot renderFn={renderTab} />
              <TabList style={styles.hidden}>{TRIGGERS}</TabList>
              <CoachDock />
            </Tabs>
          </View>
        </GlassProvider>
      </GestureRoot>
    </PathnameProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  hidden: { display: 'none' },
});
