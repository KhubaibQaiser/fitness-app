/**
 * The colours of these theme keys, to paint SVG with. Web: each is its CSS variable (`var(--gradientStart)`),
 * so the HTML is the same in either theme and `html.t_dark` decides the value (ADR-0028 Decision 5.3). Pass them
 * through `gdSvgPaint`: `var()` is a style value on an SVG element. Phones: `use-theme-colours.native.ts`.
 */
export const useThemeColours = <K extends string>(keys: readonly K[]): Record<K, string> => {
  const colours: Record<string, string> = {};
  for (const key of keys) colours[key] = `var(--${key})`;
  return colours;
};
