import { GRAIN_TILE_PX, SKY_DRIFT, SKY_OVERHANG_PX } from './sky-maths';
import { glassDeckVarsCss } from './web-vars';

/** The grain tile, exactly as shared design.md section 3 writes it (an SVG turbulence filter). */
export const GRAIN_DATA_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${GRAIN_TILE_PX}' height='${GRAIN_TILE_PX}'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='${GRAIN_TILE_PX}' height='${GRAIN_TILE_PX}' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const GD_SKY_CLASS = 'gd-sky';
export const GD_SKY_STYLE_HREF = 'gd-sky';

const drift = (name: string, d: { toX: number; toY: number; scale: number }) =>
  `@keyframes ${name}{to{transform:translate3d(${d.toX}vmax,${d.toY}vmax,0) scale(${d.scale})}}`;

/**
 * The web sky (shared design.md section 3): pure CSS, so the website downloads no Skia. The pools' place
 * and colour arrive as `--gd-pool-x`, `--gd-pool-y` and `--gd-pool-c` custom properties on each pool (the
 * colour already mixed with white, `poolColors`, so web and native draw the same sum). Reduced
 * motion stops the drift; place and colour still follow the hour.
 */
export const skyWebCss = (): string =>
  glassDeckVarsCss() +
  `.gd-sky{position:absolute;inset:0;overflow:hidden;z-index:0;pointer-events:none;background:var(--gd-base);}` +
  `.gd-sky-in{position:absolute;inset:-${SKY_OVERHANG_PX}px;}` +
  `.gd-pool{position:absolute;left:var(--gd-pool-x);top:var(--gd-pool-y);width:120vmax;height:120vmax;margin:-60vmax 0 0 -60vmax;border-radius:50%;opacity:var(--gd-pool-a);` +
  `background:radial-gradient(closest-side,var(--gd-pool-c),transparent);}` +
  `.gd-pool[data-pool="sun"]{animation:gd-drift-a ${SKY_DRIFT.sun.seconds}s ease-in-out infinite alternate;}` +
  `.gd-pool[data-pool="cool"]{animation:gd-drift-b ${SKY_DRIFT.cool.seconds}s ease-in-out infinite alternate;}` +
  drift('gd-drift-a', SKY_DRIFT.sun) +
  drift('gd-drift-b', SKY_DRIFT.cool) +
  `.gd-vig{position:absolute;inset:0 0 auto;height:260px;background:linear-gradient(var(--gd-vig) 46%,transparent);}` +
  `@media (min-width:1024px){.gd-vig{height:320px;}}` +
  `.gd-grain{position:absolute;inset:0;opacity:var(--gd-grain-a);background:${GRAIN_DATA_URI};}` +
  `@media (prefers-reduced-motion:reduce){.gd-pool[data-pool]{animation:none;}}`;
