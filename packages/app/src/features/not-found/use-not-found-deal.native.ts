import { useEffect } from 'react';
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GD_BEZIER, GD_MS, GD_SPRINGS, useReducedMotion } from '@gymos/ui';
import { NOT_FOUND_DECK } from './not-found-spec';

/** A card deals in from 46% of its height below, at .94 (inbox design.md 7.9; web `notFoundEntrance`). */
const DEAL_FROM = { y: 0.46, scale: 0.94 } as const;
const RISE_PX = 12;
/** The delays of 7.9, in ms: signed out the wordmark and the theme button rise first. */
const AT = {
  wordmark: 0,
  theme: 60,
  back: 80,
  middle: 150,
  slot: 220,
  title: 300,
  line: 340,
  buttons: 380,
} as const;
const CARD = { duration: GD_MS.card, easing: Easing.bezier(...GD_BEZIER.card) };

/** A part that rises 12 px and fades in on the layout spring after its delay. */
const useRise = (delay: number, reduced: boolean) => {
  const v = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) v.value = withDelay(delay, withSpring(1, GD_SPRINGS.layout));
  }, [delay, reduced, v]);
  return useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [{ translateY: RISE_PX * (1 - v.value) }],
  }));
};

/** A card that deals in from below to its pose on the card curve after its delay. */
const useDeal = (
  delay: number,
  reduced: boolean,
  deckHeight: number,
  to: { y: number; scale: number },
) => {
  const v: SharedValue<number> = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) v.value = withDelay(delay, withTiming(1, CARD));
  }, [delay, reduced, v]);
  const fromY = DEAL_FROM.y * deckHeight;
  return useAnimatedStyle(() => ({
    opacity: v.value,
    transform: [
      { translateY: fromY + (to.y - fromY) * v.value },
      { scale: DEAL_FROM.scale + (to.scale - DEAL_FROM.scale) * v.value },
    ],
  }));
};

/**
 * Native: the 404's entrance (inbox design.md 7.9, design 15), once on mount. The two cards and the empty place
 * deal in from below over 440 ms on the card curve (`bezier(.3, 1.4, .5, 1)`), opacity on the same curve; then
 * the title, the line and the buttons rise 12 px on the layout spring. Signed out the wordmark and the theme
 * button rise first. Reduced motion: the area fades in as one block over 120 ms `linear`, nothing moves (7.10).
 * Web: `use-not-found-entrance.ts`.
 */
export const useNotFoundDeal = (deckHeight: number) => {
  const reduced = useReducedMotion();
  const area = useSharedValue(reduced ? 0 : 1);
  useEffect(() => {
    if (reduced) area.value = withTiming(1, { duration: GD_MS.reduced, easing: Easing.linear });
  }, [reduced, area]);
  return {
    area: useAnimatedStyle(() => ({ opacity: area.value })),
    wordmark: useRise(AT.wordmark, reduced),
    theme: useRise(AT.theme, reduced),
    back: useDeal(AT.back, reduced, deckHeight, NOT_FOUND_DECK.back),
    middle: useDeal(AT.middle, reduced, deckHeight, NOT_FOUND_DECK.middle),
    slot: useDeal(AT.slot, reduced, deckHeight, { y: 0, scale: 1 }),
    title: useRise(AT.title, reduced),
    line: useRise(AT.line, reduced),
    buttons: useRise(AT.buttons, reduced),
  };
};
