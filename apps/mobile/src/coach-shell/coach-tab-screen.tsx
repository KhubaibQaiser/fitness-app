import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Screen } from 'react-native-screens';
import { CanvasPanel } from './canvas-panel';
import { useCoachTabFade } from './use-coach-tab-fade';

type CoachTabScreenProps = {
  focused: boolean;
  appear: boolean;
  /** The tab's screens are not rebuilt yet: they stand on the canvas panel above the dock (9.33). */
  panel: boolean;
  children: ReactNode;
};

/**
 * One tab of the coach shell: its own native stack, stacked over the others and crossfaded on a dock switch.
 * Only the focused tab takes touches or reaches the screen reader.
 */
export const CoachTabScreen = ({ focused, appear, panel, children }: CoachTabScreenProps) => {
  const { attached, style } = useCoachTabFade(focused, appear);
  return (
    <Screen
      enabled
      activityState={attached ? 2 : 0}
      freezeOnBlur={false}
      style={[StyleSheet.absoluteFill, { zIndex: focused ? 1 : 0 }]}
    >
      <Animated.View
        style={[styles.fill, style]}
        pointerEvents={focused ? 'auto' : 'none'}
        accessibilityElementsHidden={!focused}
        importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      >
        {panel ? <CanvasPanel>{children}</CanvasPanel> : children}
      </Animated.View>
    </Screen>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
