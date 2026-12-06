import { GLASS_LIGHT_EDGE, raisedChipRecipe, wellRecipe } from './glass-spec';
import { gdVar, glassDeckVarsCss } from './web-vars';

/**
 * The web glass rules (shared design.md section 4), reading only the `--gd-*` custom properties of
 * `web-vars.ts`. A surface is `<el class="gd-glass" data-gd-mode data-gd-depth>`, optionally
 * `data-gd-tint="g1|gd2|g2f"` (the dock, the card two back, a turning card) and `data-gd-look` (the
 * "Solid bars" preference, which the stylesheet cannot see). `@supports not`, Reduce Transparency and
 * high contrast are CSS, so they hold before hydration, as `glass/web-css.ts` does for Floodlight. The
 * last matching fallback wins, so high contrast comes last.
 */
export const GD_GLASS_CLASS = 'gd-glass';
export const GD_GLASS_STYLE_HREF = 'gd-glass';

const S = `.${GD_GLASS_CLASS}`;
const backdrop = (value: string) => `-webkit-backdrop-filter:${value};backdrop-filter:${value};`;
const blur = (depth: 'mid' | 'near') =>
  backdrop(`blur(var(--gd-blur-${depth})) saturate(var(--gd-sat-${depth}))`);

const LIGHT_EDGE = `linear-gradient(${GLASS_LIGHT_EDGE.angleDeg}deg,${GLASS_LIGHT_EDGE.stops
  .map(([at, key]) => `${key === 'transparent' ? key : gdVar(key)} ${Math.round(at * 100)}%`)
  .join(',')})`;

const solidRules = (prefix: string) =>
  `${prefix}${S}[data-gd-depth="far"]{--gd-fill:var(--gd-solid-far);${backdrop('none')}}` +
  `${prefix}${S}[data-gd-depth="mid"],${prefix}${S}[data-gd-depth="near"]{--gd-fill:var(--gd-solid-mid-near);${backdrop('none')}}`;

const contrastRules = (prefix: string) =>
  solidRules(prefix) +
  `${prefix}${S}{--gd-edge-now:var(--gd-ink2);}${prefix}${S}::before{display:none;}`;

// The numbers of the recipes are the same in both themes; the colours are variables.
const well = wellRecipe('light');
const chip = raisedChipRecipe('light');

/** The four recipes: thumb, inset field, recessed well, raised chip (shared design.md section 4). */
const recipeRules = () =>
  `.gd-thumb{background:var(--gd-thumb);box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge);}` +
  `.gd-field{background:var(--gd-field);box-shadow:inset 0 0 0 1px var(--gd-rule);}` +
  `.gd-field[data-gd-ring="edge"]{box-shadow:inset 0 0 0 1px var(--gd-edge);}` +
  `.gd-well{border-radius:${well.radius}px;padding:${well.padding}px;background:var(--gd-well);` +
  `box-shadow:inset ${well.topShadow.x}px ${well.topShadow.y}px ${well.topShadow.blur}px ${well.topShadow.spread}px var(--gd-well-sh),inset 0 -1px 0 var(--gd-well-lo),0 1px 0 var(--gd-well-lip);}` +
  `.gd-chip{display:inline-flex;align-items:center;height:${chip.height}px;padding:0 ${chip.paddingEnd}px 0 ${chip.paddingStart}px;border-radius:${chip.radius}px;background:var(--gd-thumb);` +
  `box-shadow:inset 0 1px 0 var(--gd-edge-lo),inset 0 0 0 1px var(--gd-edge),${chip.drop.x}px ${chip.drop.y}px ${chip.drop.blur}px var(--gd-well-sh);}`;

export const glassDeckWebCss = (): string =>
  glassDeckVarsCss() +
  recipeRules() +
  `${S}{position:relative;--gd-edge-now:var(--gd-edge);` +
  `background:linear-gradient(180deg,var(--gd-sheen),transparent 42%),var(--gd-fill);` +
  `box-shadow:inset 0 0 0 1px var(--gd-edge-now),var(--gd-shadow-now);}` +
  `${S}[data-gd-depth="far"]{--gd-fill:var(--gd-g1);--gd-shadow-now:var(--gd-shadow);}` +
  `${S}[data-gd-depth="mid"]{--gd-fill:var(--gd-g2);--gd-shadow-now:var(--gd-shadow-near);${blur('mid')}}` +
  `${S}[data-gd-depth="near"]{--gd-fill:var(--gd-g3);--gd-shadow-now:var(--gd-shadow-near);${blur('near')}}` +
  `${S}[data-gd-tint="g1"]{--gd-fill:var(--gd-g1);}` +
  `${S}[data-gd-tint="gd2"]{--gd-fill:var(--gd-gd2);}` +
  `${S}[data-gd-tint="g2f"]{--gd-fill:var(--gd-g2f);--gd-shadow-now:0 0 0 0 transparent;${backdrop('none')}}` +
  // The light edge: a 1 px ring inside the radius, masked so only the border shows (mid and near).
  `${S}[data-gd-depth="mid"]::before,${S}[data-gd-depth="near"]::before{content:"";position:absolute;inset:0;border-radius:inherit;padding:1px;pointer-events:none;` +
  `background:${LIGHT_EDGE};` +
  `-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;` +
  `mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);}` +
  // No blur available: the solid fill, same shape, edge, sheen and shadow.
  solidRules('[data-gd-look="solid"]') +
  `@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){${solidRules(':root ')}}` +
  `@media (prefers-reduced-transparency:reduce){${solidRules(':root ')}}` +
  contrastRules('[data-gd-look="contrast"]') +
  `@media (prefers-contrast:more){${contrastRules(':root ')}}`;
