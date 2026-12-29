import { elevation, themes } from '../tokens/floodlight.generated';
import { AVATAR_HUES, avatarColors } from './avatar/avatar-color';
import { DANGER_DARKEN, darken, STATE_LAYER_ALPHA, withAlpha } from './state-layer-colours';

type Mode = 'light' | 'dark';

/**
 * The selected segment's shadow: the light card shadow's first layer as a `box-shadow` (dark has none; O66
 * "a subtle ring and, in light, the card shadow"). A theme key, so `html.t_dark` swaps it in CSS.
 */
const SEGMENT_SHADOW: Record<Mode, string> = {
  light: '0px 1px 2px 0px rgba(22,26,32,0.06)',
  dark: 'none',
};

/**
 * Theme keys the kit's web components name instead of reading the mode while drawing (ADR-0028 Decision 5.3):
 * Tamagui emits each as a CSS variable under the theme class, so the server HTML is right in either theme.
 * Values are what the components computed per mode before (`use-state-layer`, `use-overlay-shadow`,
 * `use-segment-raise`, `use-avatar-colors`).
 */
export const componentThemeKeys = (mode: Mode): Record<string, string> => {
  const fg = themes[mode].fgPrimary;
  const danger = themes[mode].statusDangerSolid;
  return {
    stateHover: withAlpha(fg, STATE_LAYER_ALPHA.hover),
    statePress: withAlpha(fg, STATE_LAYER_ALPHA.press),
    dangerHover: darken(danger, DANGER_DARKEN.hover),
    dangerPress: darken(danger, DANGER_DARKEN.press),
    overlayShadow: elevation[mode].overlay,
    segmentShadow: SEGMENT_SHADOW[mode],
    ...Object.fromEntries(
      AVATAR_HUES.flatMap((_, slot) => {
        const { bg, fg: initials } = avatarColors(slot, mode === 'dark');
        return [
          [`avatarBg${slot}`, bg],
          [`avatarFg${slot}`, initials],
        ];
      }),
    ),
  };
};
