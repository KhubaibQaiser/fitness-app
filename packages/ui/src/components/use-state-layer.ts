/**
 * The hovered and pressed state layers, as the flat-clause colours a kit control takes. Web: theme keys
 * (`component-theme-keys.ts`) that resolve to CSS variables on `html.t_dark`, so the HTML is the same in
 * either theme (ADR-0028 Decision 5.3). Phones: `use-state-layer.native.ts` (real colours).
 */
const LAYER = {
  hover: 'stateHover',
  press: 'statePress',
  dangerHover: 'dangerHover',
  dangerPress: 'dangerPress',
} as const;

export type StateLayer = { [K in keyof typeof LAYER]: string };

export const useStateLayer = (): StateLayer => LAYER;
