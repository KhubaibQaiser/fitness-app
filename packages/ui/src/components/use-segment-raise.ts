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
// Dark: neither, as the kit sheet and Today's mock draw it; `bg.raised` over the track is the raise. The
// 1 px border stays, transparent, so the segment keeps its size.
const DARK = { borderColor: 'transparent', shadow: {} } as const;

/** The selected segment's ring and shadow for the nearest theme's mode, as `use-overlay-shadow.ts` picks its mode. */
export const useSegmentRaise = () => (useThemeName().startsWith('dark') ? DARK : LIGHT);
