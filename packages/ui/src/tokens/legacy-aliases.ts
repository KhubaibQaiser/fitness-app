import type { themes } from './floodlight.generated';

export type FloodlightThemeKey = keyof (typeof themes)['light'];

/**
 * Today's theme names pointed at Floodlight keys (tokens.md §2.2), so current screens keep rendering until
 * they move to the new names. Q5 deletes this block.
 */
export const legacyAliases = {
  // tokens.md §2.2
  canvas: 'bgCanvas',
  surface: 'bgSurface',
  textPrimary: 'fgPrimary',
  textSecondary: 'fgSecondary',
  textFaint: 'fgFaint',
  accentBg: 'actionBg',
  accentText: 'actionText',
  accentWash: 'actionWash',
  alertText: 'statusDangerText',
  alertWash: 'statusDangerWash',
  // §2.2 names marigold, which Floodlight doesn't have; the approved token sheet uses aqua (rulings O52).
  milestoneFill: 'accentAquaFill',
  warning: 'statusWarningSolid',
  // §2.2 says `*Solid`. Today both are text tones (danger is alertText), and `*Text` equals `*Solid` in
  // light but reaches 4.5:1 on dark surfaces, where the solid red and green don't.
  success: 'statusSuccessText',
  danger: 'statusDangerText',

  // The other names today's screens and kit read.
  color: 'fgPrimary',
  textMuted: 'fgSecondary',
  placeholderColor: 'fgFaint',
  chipText: 'fgSecondary',
  border: 'borderSubtle',
  borderColor: 'borderSubtle',
  track: 'borderSubtle',
  borderColorHover: 'borderControl',
  surfaceHover: 'bgHover',
  elevatedBg: 'bgHover',
  cardBg: 'bgSurface',
  sidebar: 'bgSurface',
  screenBg: 'bgCanvas',
  coachCanvas: 'bgCanvas',
  canvasTint: 'bgCanvas',
  primary: 'actionBg',
  primaryHover: 'actionBgHover',
  primaryFg: 'actionFg',
  primaryMuted: 'actionWash',
  accent: 'actionText',
  // `accent` and `danger` are text tones, light in dark mode, so their fill labels can't be white there.
  accentFg: 'fgInverse',
  accentWashText: 'actionWashText',
  coachAccentText: 'actionText',
  coachAccentWash: 'actionWash',
  alertWashText: 'statusDangerWashText',
  dangerFg: 'fgInverse',
  dangerMuted: 'statusDangerWash',
  successFg: 'statusSuccessOnSolid',
  successMuted: 'statusSuccessWash',
  warningFg: 'statusWarningOnSolid',
  warningMuted: 'statusWarningWash',
  info: 'statusInfoText',
  infoMuted: 'statusInfoWash',
  milestoneText: 'accentAquaText',
  milestoneWash: 'accentAquaWash',
  milestoneMuted: 'accentAquaWash',
  milestoneStroke1: 'accentAquaFill',
  milestoneStroke2: 'accentAquaStrong',
  // Rings, the weave line and the weight chart: the coach gradient on the ultramarine viz ramp.
  gradientStart: 'vizSequential5',
  gradientEnd: 'vizSequential7',
  weaveStroke1: 'vizSequential5',
  weaveStroke2: 'vizSequential7',
  // The client role colours are dropped (rulings T9); the kit's client ring and weave use aqua.
  clientGradientStart: 'accentAquaFill',
  clientGradientEnd: 'accentAquaStrong',
  clientWeaveStroke1: 'accentAquaFill',
  clientWeaveStroke2: 'accentAquaStrong',
} as const satisfies Record<string, FloodlightThemeKey>;

type Theme = Record<FloodlightThemeKey, string>;

export const withLegacyAliases = <T extends Theme>(theme: T) => ({
  ...theme,
  ...(Object.fromEntries(
    Object.entries(legacyAliases).map(([oldName, key]) => [oldName, theme[key]]),
  ) as Record<keyof typeof legacyAliases, string>),
});
