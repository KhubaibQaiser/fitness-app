import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { GD_FORM, GD_MS, GD_SPRINGS, gdExchangeMoves, useReducedMotion } from '@gymos/ui';

/**
 * Native panel (9.10, 10.8): the height is a shared value set from `onLayout` of the incoming content and
 * moved with `withSpring(layout)`; the first layout, a layout before the screen is ready and every layout under
 * reduced motion set it at once. A change of `contentKey` mounts the new content with `entering` (from 16 px,
 * 100 ms in, on the layout spring) and shows the old one once more in an absolutely placed layer at the panel's
 * 12 px padding (`leaving`), so the new content never sits below it and `onLayout` measures only the incoming
 * content. Reduced motion: no leaving layer, a 120 ms fade in. The top edge is not carried (see the build log).
 */
export const useGdPanel = (
  contentKey: string,
  direction: 1 | -1,
  ready: boolean,
  children: ReactNode,
) => {
  const reduced = useReducedMotion();
  const height = useSharedValue<number | null>(null);
  // Until the first measure the content sits in the flow and sizes the panel, so no frame shows it collapsed;
  // the panel has no height yet, so nothing feeds back. After it, the content is measured out of the flow.
  const [measured, setMeasured] = useState(false);
  const onContentLayout = (e: LayoutChangeEvent) => {
    const next = e.nativeEvent.layout.height + 2 * GD_FORM.panel.padding;
    height.value =
      height.value === null || !ready || reduced ? next : withSpring(next, GD_SPRINGS.layout);
    setMeasured(true);
  };
  const heightStyle = useAnimatedStyle(() =>
    height.value === null ? {} : { height: height.value },
  );
  // `shown` trails the key by one commit, so the commit that mounts the new content knows it is an exchange.
  const [shown, setShown] = useState(contentKey);
  const [leaving, setLeaving] = useState<{ key: string; node: ReactNode } | null>(null);
  const last = useRef({ key: contentKey, node: children });
  useEffect(() => {
    last.current = { key: contentKey, node: children };
  });
  useLayoutEffect(() => {
    if (shown === contentKey) return;
    if (ready && !reduced) setLeaving(last.current);
    setShown(contentKey);
    // Runs on a change of key only.
  }, [contentKey]);
  const entering = useMemo(() => {
    const { inFrom } = gdExchangeMoves(direction);
    const { inDelayMs } = GD_FORM.panel.exchange;
    const enter: EntryExitAnimationFunction = () => {
      'worklet';
      return {
        initialValues: { opacity: 0, transform: [{ translateX: inFrom }] },
        animations: {
          opacity: withDelay(inDelayMs, withSpring(1, GD_SPRINGS.layout)),
          transform: [{ translateX: withDelay(inDelayMs, withSpring(0, GD_SPRINGS.layout)) }],
        },
      };
    };
    return reduced ? FadeIn.duration(GD_MS.reduced).easing(Easing.linear) : enter;
  }, [direction, reduced]);
  const exchanging = ready && shown !== contentKey;
  return {
    heightStyle,
    onContentLayout,
    measured,
    entering: exchanging ? entering : undefined,
    leaving,
    outTo: gdExchangeMoves(direction).outTo,
    onLeft: (key: string) => setLeaving((now) => (now?.key === key ? null : now)),
  };
};
