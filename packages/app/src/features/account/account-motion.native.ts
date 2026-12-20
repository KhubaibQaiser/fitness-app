import { Easing, ReduceMotion } from 'react-native-reanimated';

/** CSS `ease`, the curve web's opacity transitions run on, since they name none (`account-web-css.ts`, 7.3, 7.8). */
export const ACCOUNT_EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
/** The screen chooses the reduced motion itself (7.9), so Reanimated must not cut it again for the system setting. */
export const ACCOUNT_OWN_MOTION = ReduceMotion.Never;
