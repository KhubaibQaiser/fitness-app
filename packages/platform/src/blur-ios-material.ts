import type { BlurTint } from 'expo-blur';
import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import type { GlassTier } from '@gymos/ui';

/** iOS only (`blur-surface.ios.tsx`). System materials, not the web tints (tokens.md §9.4). */
export const IOS_MATERIAL: Record<
  Exclude<GlassTier, 'scrim'>,
  Record<'light' | 'dark', BlurTint>
> = {
  chrome: { light: 'systemChromeMaterialLight', dark: 'systemChromeMaterialDark' },
  sheet: { light: 'systemMaterialLight', dark: 'systemMaterialDark' },
};

let liquid: boolean | undefined;

/**
 * Liquid Glass on iOS 26. Read on first render, not at import, so an app that never draws glass needs
 * no native module. Some iOS 26 betas lack the API and crash without the second check (expo/expo#40911).
 */
export const hasLiquidGlass = (): boolean =>
  (liquid ??= isLiquidGlassAvailable() && isGlassEffectAPIAvailable());
