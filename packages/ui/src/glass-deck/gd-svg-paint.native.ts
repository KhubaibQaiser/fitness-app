/** Native: SVG colours are props. The web file puts them in `style` (`gd-svg-paint.ts`). */
export const gdSvgPaint = (paint: Readonly<Record<string, string | number>>): object => paint;
