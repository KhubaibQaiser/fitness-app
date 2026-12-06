/* eslint-disable @typescript-eslint/no-deprecated -- this file is the one place Today uses them; see below */
import { Gesture } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

/**
 * Native Today's two deprecated APIs, kept in one place to move later (PR 8 follow-up):
 * - `runOnJS`: Reanimated 4 points to `scheduleOnRN` in `react-native-worklets`, which `packages/app` does
 *   not declare; adding it is a new dependency, out of this PR's scope.
 * - Gesture Handler 3's builder (`Gesture.Pan()` and friends): the hook API (`usePanGesture`) still works the
 *   same, but the card's drag was written against the designers' notes, which name the builder. The builder
 *   still ships in 3.3.
 */
export const toJS = runOnJS;
export const panGesture = () => Gesture.Pan();
export const tapGesture = () => Gesture.Tap();
export const exclusiveGestures = (...g: Parameters<typeof Gesture.Exclusive>) =>
  Gesture.Exclusive(...g);
