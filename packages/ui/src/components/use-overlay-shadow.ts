/**
 * The overlay shadow. Web: the `overlayShadow` theme key as a CSS variable, so it follows `html.t_dark` and the
 * HTML is the same in either theme (ADR-0028 Decision 5.3). Phones: `use-overlay-shadow.native.ts`.
 */
export const useOverlayShadow = (): string => 'var(--overlayShadow)';
