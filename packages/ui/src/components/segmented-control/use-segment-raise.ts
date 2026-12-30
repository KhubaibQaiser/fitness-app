/**
 * The selected segment's ring and shadow. Web: the shadow is the `segmentShadow` theme key as a CSS variable,
 * so it follows `html.t_dark` (ADR-0028 Decision 5.3). Phones: `use-segment-raise.native.ts`.
 */
const RAISE = {
  borderColor: 'borderSubtle',
  shadow: { boxShadow: 'var(--segmentShadow)' },
} as const;

export const useSegmentRaise = () => RAISE;
