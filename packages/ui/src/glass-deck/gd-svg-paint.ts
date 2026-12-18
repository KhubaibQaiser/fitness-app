/**
 * The colour props of an SVG element (`stroke`, `fill`, `stopColor`). On the web they go through `style`, not
 * attributes: `var(--gd-…)` is a style value, and no official source confirms it in an SVG presentation attribute.
 * Spread the result on the element. The native file passes them as props (native has no CSS variables).
 */
export const gdSvgPaint = (paint: Readonly<Record<string, string | number>>): object => ({
  style: paint,
});
