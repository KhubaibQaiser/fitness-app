import type { ViewStyle } from 'react-native';
import type { TodayTransition } from './today-motion-style';

/**
 * Native: CSS transitions and web-only style keys do not exist. The shared views that use these get no
 * extra style; their motion is in the native twins (`*.native.tsx`) with Reanimated. A web value such as
 * `maxWidth: '36ch'` must not reach a native view, which would read it as a bad dimension.
 */
export const tr = (_name: TodayTransition, _reduced: boolean): ViewStyle => ({});

export const webStyle = (_css: Record<string, string | number>): ViewStyle => ({});
