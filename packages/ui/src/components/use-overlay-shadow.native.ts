import { useThemeName } from 'tamagui';
import { overlayShadow } from './field-css';

/** Phones: the overlay shadow of the nearest theme's mode (native has no hydration and no CSS variables). */
export const useOverlayShadow = (): string =>
  overlayShadow(useThemeName().startsWith('dark') ? 'dark' : 'light');
