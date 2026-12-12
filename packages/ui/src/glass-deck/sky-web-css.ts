import { gdSideAt } from './gd-side-css';
import { GRAIN_TILE_PX, SKY_OVERHANG_PX } from './sky-maths';
import { glassDeckVarsCss } from './web-vars';

/** The grain tile, exactly as shared design.md section 3 writes it (an SVG turbulence filter). */
export const GRAIN_DATA_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${GRAIN_TILE_PX}' height='${GRAIN_TILE_PX}'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='${GRAIN_TILE_PX}' height='${GRAIN_TILE_PX}' filter='url(%23n)'/%3E%3C/svg%3E")`;

export const GD_SKY_CLASS = 'gd-sky';
export const GD_SKY_STYLE_HREF = 'gd-sky';

/**
 * The web sky (shared design.md section 3): pure CSS, so the website downloads no Skia. The pools' place
 * and colours arrive as `--gd-pool-x`, `--gd-pool-y`, `--gd-pool-c-light` and `--gd-pool-c-dark` custom
 * properties on each pool (each colour already mixed with white, `poolColors`, so web and native draw the
 * same sum); the `<html>` theme class picks the colour, so it is right before hydration (ADR-0028 W1a). The pools do not
 * move (ruling O237); place and colour follow the hour.
 */
export const skyWebCss = (): string =>
  glassDeckVarsCss() +
  `.gd-sky{position:absolute;inset:0;overflow:hidden;z-index:0;pointer-events:none;background:var(--gd-base);}` +
  `.gd-sky-in{position:absolute;inset:-${SKY_OVERHANG_PX}px;}` +
  `.gd-pool{position:absolute;left:var(--gd-pool-x);top:var(--gd-pool-y);width:120vmax;height:120vmax;margin:-60vmax 0 0 -60vmax;border-radius:50%;opacity:var(--gd-pool-a);` +
  `--gd-pool-c:var(--gd-pool-c-light);background:radial-gradient(closest-side,var(--gd-pool-c),transparent);}` +
  `html.t_dark .gd-pool{--gd-pool-c:var(--gd-pool-c-dark);}` +
  `.gd-vig{position:absolute;inset:0 0 auto;height:260px;background:linear-gradient(var(--gd-vig) 46%,transparent);}` +
  `@media (min-width:1024px){.gd-vig{height:320px;}}` +
  // Clients (design.md 3.6): the veil stands in for the vignette, whole screen on a phone, the roster side on desktop.
  `.gd-veil{position:absolute;inset:0;background:var(--gd-veil);}` +
  `@media (min-width:1024px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(212)},transparent ${gdSideAt(452)});}}` +
  `@media (min-width:1280px){.gd-veil{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(292)},transparent ${gdSideAt(572)});}}` +
  // The Inbox (design.md 3.6): 40 px past its column's right edge (content start + 680), then a 180 px fade (280 from 1280); the start is 248, or 96 beside the compact sidebar.
  `@media (min-width:1024px){.gd-veil-inbox{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(720)},transparent ${gdSideAt(900)});}}` +
  `@media (min-width:1280px){.gd-veil-inbox{background:linear-gradient(90deg,var(--gd-veil) 0,var(--gd-veil) ${gdSideAt(720)},transparent ${gdSideAt(1000)});}}` +
  `.gd-grain{position:absolute;inset:0;opacity:var(--gd-grain-a);background:${GRAIN_DATA_URI};}`;
