import { useEffect, useRef } from 'react';
import {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  GD_BEZIER,
  GD_LIST,
  GD_MS,
  GD_SPRINGS,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
} from '@gymos/ui';

/**
 * The phone lens's place and look (design.md 5.8, shared 9.16): it travels (top and height on the control
 * spring) only from a place it already showed at; a first appearance cuts and fades over 240 ms. Reduced
 * motion: cuts, fades over 120 ms.
 */
export const useInboxNativeLens = (
  box: { top: number; height: number } | null,
  reduced: boolean,
) => {
  const never = ReduceMotion.Never;
  const wasOn = useRef(false);
  const last = useRef({ top: 0, height: 0 });
  if (box !== null) last.current = box;
  const top = useSharedValue(0);
  const height = useSharedValue(0);
  const opacity = useSharedValue(0);
  useEffect(() => {
    const travels = box !== null && wasOn.current && !reduced;
    wasOn.current = box !== null;
    const at = box ?? last.current;
    top.value = travels
      ? withSpring(at.top, { ...GD_SPRINGS.control, reduceMotion: never })
      : at.top;
    height.value = travels
      ? withSpring(at.height, { ...GD_SPRINGS.control, reduceMotion: never })
      : at.height;
    opacity.value = withTiming(box === null ? 0 : 1, {
      duration: reduced ? GD_MS.reduced : GD_MS.move,
      easing: reduced ? Easing.linear : Easing.bezier(...GD_BEZIER.ease),
      reduceMotion: never,
    });
  }, [box, reduced, top, height, opacity, never]);
  const move = useAnimatedStyle(() => ({
    opacity: opacity.value,
    height: height.value,
    transform: [{ translateY: top.value }],
  }));
  const { lift } = GD_LIST.lens;
  const shadow = [
    {
      offsetX: lift.x,
      offsetY: lift.y,
      blurRadius: lift.blur,
      spreadDistance: lift.spread,
      color: GLASS_DECK_COLORS[useGlassDeckMode()].liftSh,
    },
  ];
  return { move, shadow };
};
