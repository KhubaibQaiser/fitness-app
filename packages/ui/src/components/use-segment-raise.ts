import { useThemeName } from 'tamagui';

// Light: the `border.subtle` ring and the light card shadow (`elevation.card`).
const LIGHT = {
  borderColor: 'borderSubtle',
  shadow: {
    shadowColor: 'rgba(22,26,32,0.06)',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },
} as const;
// Dark: the same ring and no shadow, the approved text (O66, `docs/revamp/20-foundation.md`: "a subtle ring
// and, in light, the card shadow"); dark's `elevation.card` is none.
const DARK = { borderColor: 'borderSubtle', shadow: {} } as const;

/** The selected segment's ring and shadow for the nearest theme's mode, as `use-overlay-shadow.ts` picks its mode. */
export const useSegmentRaise = () => (useThemeName().startsWith('dark') ? DARK : LIGHT);
