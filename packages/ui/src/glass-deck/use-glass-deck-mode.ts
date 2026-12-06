import { useThemeName } from 'tamagui';
import type { GlassDeckMode } from './mode';

/** The app's own light or dark mode (it may differ from the system's), from the nearest Tamagui theme. */
export const useGlassDeckMode = (): GlassDeckMode =>
  useThemeName().startsWith('dark') ? 'dark' : 'light';
