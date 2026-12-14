import { animations } from '@tamagui/config/animations-css';
import { createTamagui } from 'tamagui';
import { DESKTOP_MIN_WIDTH_PX, DESKTOP_RANGE_MIN_PX, TABLET_RANGE_MIN_PX } from './breakpoints';
import { componentThemeKeys } from './components/component-theme-keys';
import {
  v4DarkTheme,
  v4LightTheme,
  v4Media,
  v4Settings,
  v4Shorthands,
  v4Tokens,
} from './config-v4-values';
import { fonts } from './fonts';
import { COMPILED_BRAND } from './theme/tenant-brand';
import { brandThemeKeys, deriveBrandTheme, withTenantBrand } from './tokens/brand-theme';
import { themes as floodlight, primitiveColors } from './tokens/floodlight.generated';
import { withLegacyAliases } from './tokens/legacy-aliases';

type BaseTheme = { [Key in keyof typeof v4LightTheme]: string };

// The compiled brand, from the bootstrap manifest. The tenant's own brand replaces it at runtime
// (theme/tenant-brand.ts): CSS variables set in the browser on web (ADR-0028 W4b), `updateTheme` on native.
const brand = deriveBrandTheme(COMPILED_BRAND);
for (const line of brand.log) console.warn(line);

/**
 * One mode: Tamagui's own base keys (U4's v4 copy, read by Tamagui's components), the Floodlight semantic
 * keys with the tenant's action keys and focus ring, and today's names pointed at them.
 */
const modeTheme = (v4Base: BaseTheme, mode: 'light' | 'dark') =>
  withLegacyAliases({
    ...v4Base,
    ...withTenantBrand(floodlight[mode], brandThemeKeys(brand, mode)),
    ...componentThemeKeys(mode),
  });

/** Tamagui 3's component skins read kebab-case theme keys; alias them to the values above. */
const withSkinKeys = <T extends ReturnType<typeof modeTheme>>(theme: T) => ({
  ...theme,
  background: theme.background,
  'background-hover': theme.backgroundHover,
  'background-press': theme.backgroundPress,
  'background-focus': theme.backgroundFocus,
  'border-color': theme.borderColor,
  'border-color-hover': theme.borderColorHover,
  'border-color-press': theme.borderColorPress,
  'border-color-focus': theme.borderColorFocus,
  'color-hover': theme.colorHover,
  'color-press': theme.colorPress,
  'color-focus': theme.colorFocus,
  // Placeholders need 4.5:1 (F1); config v4's grey, which inputs showed until F1, is 3.2:1 on white.
  'placeholder-color': theme.placeholderColor,
  'outline-color': theme.outlineColor,
  'shadow-color': theme.shadowColor,
  'accent-background': theme.accentBackground,
  'accent-color': theme.accentColor,
  'color-transparent': theme.colorTransparent,
  // v3's 11-step ramp from v2's 12 steps (the upgrade guide's mapping; endpoints exact).
  'color-1': theme.color1,
  'color-2': theme.color2,
  'color-3': theme.color3,
  'color-4': theme.color4,
  'color-5': theme.color5,
  'color-6': theme.color6,
  'color-7': theme.color8,
  'color-8': theme.color9,
  'color-9': theme.color10,
  'color-10': theme.color11,
  'color-11': theme.color12,
  // Not colours, so not in the token source; kept at today's values until F5 moves cards and controls
  // to the Floodlight radius scale.
  radiusCard: 16,
  radiusControl: 8,
});

export const config = createTamagui({
  animations,
  shorthands: v4Shorthands,
  media: {
    ...v4Media,
    md: { minWidth: DESKTOP_MIN_WIDTH_PX },
    maxMd: { maxWidth: DESKTOP_MIN_WIDTH_PX },
    // The 0.02 px gap keeps a fractional web width (page zoom) from falling between the two ranges.
    tablet: { minWidth: TABLET_RANGE_MIN_PX, maxWidth: DESKTOP_RANGE_MIN_PX - 0.02 },
    desktop: { minWidth: DESKTOP_RANGE_MIN_PX },
  },
  tokens: {
    ...v4Tokens,
    color: primitiveColors,
    space: {
      ...v4Tokens.space,
      '2xs': 2,
      xs: 4,
      sm: 6,
      md: 8,
      lg: 10,
      xl: 12,
      '2xl': 14,
      '3xl': 16,
      '4xl': 20,
      '5xl': 24,
      '6xl': 32,
      '7xl': 40,
      '8xl': 48,
      '9xl': 64,
    },
    radius: {
      ...v4Tokens.radius,
      md: 8,
      lg: 12,
      xl: 16,
      '2xl': 24,
      full: 999,
      card: 16,
      control: 8,
      pill: 999,
    },
  },
  // F2: the role scale, Inter for UI and numbers, Archivo for display (packages/ui/src/fonts).
  fonts,
  themes: {
    light: withSkinKeys(modeTheme(v4LightTheme, 'light')),
    dark: withSkinKeys(modeTheme(v4DarkTheme, 'dark')),
    light_glass: floodlight.light_glass,
    dark_glass: floodlight.dark_glass,
  },
  settings: {
    ...v4Settings,
    selectionStyles: (theme: Record<string, unknown>) =>
      theme.color5 ? { backgroundColor: theme.color5, color: theme.color11 } : null,
    onlyAllowShorthands: false,
  },
});

export type AppConfig = typeof config;

export default config;
