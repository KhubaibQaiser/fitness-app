import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdDock } from '@gymos/app/glass-deck/gd-dock/gd-dock';
import { useCoachDock } from './use-coach-dock';

/**
 * The coach shell's one dock (shared 9.3 "On native", O409), mounted once above every tab stack: it enters once,
 * after sign-in or a cold launch, and its thumb slides from item to item. Away, it takes no touch and is hidden
 * from the screen reader.
 */
export const CoachDock = () => {
  const dock = useCoachDock();
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, dock.style]}
      pointerEvents={dock.away ? 'none' : 'box-none'}
      accessibilityElementsHidden={dock.away}
      importantForAccessibility={dock.away ? 'no-hide-descendants' : 'auto'}
    >
      <GdDock active={dock.active} onNavigate={dock.go} />
    </Animated.View>
  );
};
