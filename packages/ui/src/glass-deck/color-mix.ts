export type Rgb = readonly [r: number, g: number, b: number];

/** `#rrggbb` to channels. Throws on anything else: a malformed token is a bug, not a fallback. */
export const hexToRgb = (hex: string): Rgb => {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`hexToRgb: not a #rrggbb colour: ${hex}`);
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
};

/**
 * `color-mix(in srgb, pc lm, white)` (shared design.md section 2.4), which React Native lacks: each
 * channel is `pc * lm + 255 * (1 - lm)`. `lm` is .65 in light (35% white) and 1 in dark (unmixed).
 * Channels stay fractional so a gradient can blend them; round when writing a colour string.
 */
export const mixWithWhite = (pc: Rgb, lm: number): Rgb => {
  if (!(lm >= 0 && lm <= 1)) throw new Error(`mixWithWhite: lm must be 0 to 1, got ${lm}`);
  const [r, g, b] = pc;
  const mix = (channel: number): number => channel * lm + 255 * (1 - lm);
  return [mix(r), mix(g), mix(b)];
};

/** `rgb(r,g,b)` with each channel rounded, as the doc writes the sky keys. */
export const rgbString = ([r, g, b]: Rgb): string =>
  `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;

/**
 * `rgba(r,g,b,a)` or `rgb(r,g,b)` into a colour and an opacity, for SVG stops, which take them apart.
 * Throws on anything else.
 */
export const colorAndOpacity = (css: string): { color: string; opacity: number } => {
  const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(css);
  if (m === null) throw new Error(`colorAndOpacity: not an rgb() or rgba() colour: ${css}`);
  return { color: `rgb(${m[1]},${m[2]},${m[3]})`, opacity: m[4] === undefined ? 1 : Number(m[4]) };
};

/** `#rrggbb` at a share of its alpha: `color-mix(in srgb, token 62%, transparent)` as one colour string. */
export const hexWithAlpha = (hex: string, alpha: number): string => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
};

/** A colour already written as a Glass Deck CSS variable, `var(--gd-…)` (the web components' colours). */
export const isGdVar = (color: string): boolean => /^var\(--gd-[a-z0-9-]+\)$/.test(color);
