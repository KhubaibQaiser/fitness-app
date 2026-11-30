import { useThemeName } from 'tamagui';
import { overlayShadow } from './field-css';

/** The overlay shadow for the nearest theme's mode, as `use-sheet-glass.ts` picks its mode. */
export const useOverlayShadow = (): string =>
  overlayShadow(useThemeName().startsWith('dark') ? 'dark' : 'light');
