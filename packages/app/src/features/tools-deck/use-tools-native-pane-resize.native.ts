import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GD_SPRINGS } from '@gymos/ui';
import type { ToolsCalc } from './use-tools-screen';

const LAYOUT = { ...GD_SPRINGS.layout, reduceMotion: ReduceMotion.Never };

/**
 * Native: a Tools pane taking its new height on a calculator change (Tools 7.3, 7.4), as web's `resize()` does
 * (`use-tools-motion.ts`): the pane's own height runs from the old to the new on the layout spring, clipped while
 * it runs, then the pane is its natural height again. Nothing else resizes it with motion.
 *
 * When the calculator changes, a layout effect reads the new content's height synchronously and, in the same
 * frame, holds the pane at the old height before the spring takes it to the new one (React Native's New
 * Architecture: https://reactnative.dev/blog/2024/10/23/the-new-architecture-is-here, `useLayoutEffect`). If the
 * content moves again while it runs, the spring follows it. Reduced motion: a change cuts (7.8).
 */
export const useToolsNativePaneResize = (calc: ToolsCalc, reduced: boolean) => {
  const content = useRef<ComponentRef<typeof View>>(null);
  const height = useSharedValue(0);
  // The content's height as last laid out, and whether a change is running; written in effects and events only.
  const natural = useRef<number | null>(null);
  const running = useRef(false);
  const shown = useRef(calc);
  const [from, setFrom] = useState<number | null>(null);
  const end = useCallback(() => {
    running.current = false;
    setFrom(null);
  }, []);
  const springTo = useCallback(
    (to: number) => {
      height.value = withSpring(to, LAYOUT, (finished) => {
        if (finished === true) scheduleOnRN(end);
      });
    },
    [height, end],
  );
  useLayoutEffect(() => {
    const before = natural.current;
    const changed = shown.current !== calc;
    shown.current = calc;
    const now = content.current?.getBoundingClientRect().height;
    if (now === undefined) return;
    natural.current = now;
    if (!changed || reduced || before === null || Math.abs(now - before) < 0.5) return;
    running.current = true;
    height.value = before;
    springTo(now);
    setFrom(before);
  }, [calc, reduced, height, springTo]);
  const onContentLayout = (e: LayoutChangeEvent) => {
    natural.current = e.nativeEvent.layout.height;
    if (running.current) springTo(natural.current);
  };
  const heightStyle = useAnimatedStyle(() => ({ height: height.value }));
  return {
    contentRef: content,
    /** The pane's box while a change runs (the old height first), else nothing: the pane is its natural height. */
    boxStyle: from === null ? undefined : [{ height: from }, heightStyle],
    /** Clip the content to the pane while the height runs, as web's `overflow: hidden` keyframes. */
    clipping: from !== null,
    onContentLayout,
  };
};
