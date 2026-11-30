import { useTheme } from 'tamagui';

const HEX = /^#([0-9a-f]{6})$/i;

const channels = (hex: string) => {
  const match = HEX.exec(hex);
  if (!match?.[1]) throw new Error(`state layer: expected a #RRGGBB colour, got "${hex}"`);
  const n = Number.parseInt(match[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
};

/** `hex` at `alpha`, written without spaces so it fits a Tamagui flat clause ("transparent hover:rgba(…)"). */
export const withAlpha = (hex: string, alpha: number) =>
  `rgba(${channels(hex).join(',')},${alpha})`;

/** `hex` mixed with black: the destructive button's hover and pressed fills (no danger hover tokens exist). */
export const darken = (hex: string, amount: number) =>
  `#${channels(hex)
    .map((c) =>
      Math.round(c * (1 - amount))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** O66: secondary, ghost, chips, menu items and rows lay `fg.primary` over themselves, 8% hovered and 14% pressed. */
export const STATE_LAYER_ALPHA = { hover: 0.08, press: 0.14 } as const;

/** The hovered and pressed state layer in this theme, as flat-clause colours. */
export const useStateLayer = () => {
  const fg = String(useTheme().fgPrimary?.val);
  return {
    hover: withAlpha(fg, STATE_LAYER_ALPHA.hover),
    press: withAlpha(fg, STATE_LAYER_ALPHA.press),
  };
};
