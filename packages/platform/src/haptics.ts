import type { HapticEvent } from './haptics-map';

/**
 * Web: a no-op on purpose. iOS Safari has no `navigator.vibrate`, and buzzing a desktop means nothing.
 * The native file (`haptics.native.ts`) maps each event per motion.md §3.6.
 */
export const haptic: (event: HapticEvent) => void = () => undefined;

export type { HapticEvent } from './haptics-map';
