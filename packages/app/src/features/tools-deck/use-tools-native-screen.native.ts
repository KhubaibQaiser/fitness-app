import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { toolsPinned } from './tools-pin';
import { useToolsGuides } from './use-tools-guides';
import { useToolsNativeLook } from './use-tools-native-look.native';
import { useToolsScreen } from './use-tools-screen';

/**
 * Native: the Tools screen's model (the shared `useToolsScreen`, every number from `tools-results.ts`), its
 * guides panel, its look, the results pane's pinned state from the scroll offset (shared 9.34; never in the
 * error state) and the live region's words, said by VoiceOver after the queue (web's `aria-live="polite"`).
 */
export const useToolsNativeScreen = () => {
  const m = useToolsScreen();
  const guides = useToolsGuides(m.calc);
  const look = useToolsNativeLook();
  const { top } = useSafeAreaInsets();
  const [stuck, setStuck] = useState(false);
  const plateBottom = useRef<number | null>(null);
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibilityWithOptions(m.say, { queue: true });
  }, [m.say]);
  return {
    m,
    guides,
    look,
    top,
    stuck: stuck && !m.failed,
    // Only a crossing sets state, so a scroll re-renders the screen twice at most.
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = toolsPinned(e.nativeEvent.contentOffset.y, plateBottom.current);
      if (next !== stuck) setStuck(next);
    },
    onPlateLayout: (e: LayoutChangeEvent) => {
      plateBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
    },
  };
};
