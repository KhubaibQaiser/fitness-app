import { colorAndOpacity, hexWithAlpha } from './color-mix';
import { GLASS_DECK_COLORS } from './colors';
import { GD_GOAL_LINE_MIX } from './gd-chart-maths';
import { gdErrorEdge } from './gd-form-logic';
import { GD_LIGHT_SWEEP } from './gd-form-tokens';
import { gdRowStatusLook } from './gd-list-logic';
import { GLASS_DECK_STRENGTH, KIND_LIGHT_PCM } from './kind-lights';
import { GLASS_DECK_MODES, type GlassDeckMode } from './mode';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_BLUR, GLASS_LENS_FILL, GLASS_SOLID, GLASS_TINTS } from './tuning';

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** `var(--gd-edge-hi)` for the token `edgeHi`. */
export const gdVar = (name: string): string => `var(--gd-${kebab(name)})`;

/**
 * Every Glass Deck token of one theme as CSS custom properties (`--gd-ink`, `--gd-g2`, `--gd-blur-mid`,
 * `--gd-pcm-flag`...). The web stylesheets read only these, so the token files stay the one place a value
 * changes.
 */
export const glassDeckVars = (mode: GlassDeckMode): Record<string, string> => {
  const vars: Record<string, string> = {};
  const c = GLASS_DECK_COLORS[mode];
  // The sheen's white and its alpha apart: an SVG gradient stop takes `stop-color` and `stop-opacity` separately.
  const sheen = colorAndOpacity(c.sheen);
  // A flag or overdue status on the focus lens keeps its kind colour in light and turns `ink` in dark.
  const lensText = (kind: 'flag' | 'overdue') =>
    c[gdRowStatusLook(kind, true, mode === 'dark').text];
  const put = (group: string, entries: Readonly<Record<string, string | number>>) => {
    for (const [name, value] of Object.entries(entries))
      vars[`--gd-${group}${kebab(name)}`] = String(value);
  };
  put('', GLASS_DECK_COLORS[mode]);
  put('', GLASS_TINTS[mode]);
  put('pcm-', KIND_LIGHT_PCM[mode]);
  put('', {
    lensFill: GLASS_LENS_FILL[mode],
    goalLine: hexWithAlpha(c.ink2, GD_GOAL_LINE_MIX),
    // The waiting primary's band of light (9.14) and a field's soft error edge (9.11).
    ls: GD_LIGHT_SWEEP[mode].ls,
    ls0: GD_LIGHT_SWEEP[mode].ls0,
    errorEdge: gdErrorEdge(c.flag),
    sheenC: sheen.color,
    sheenA: sheen.opacity,
    statusLensFlag: lensText('flag'),
    statusLensOver: lensText('overdue'),
    solidFar: GLASS_SOLID[mode].far,
    solidMidNear: GLASS_SOLID[mode].midNear,
    shadow: shadowsCss(GLASS_DECK_SHADOWS[mode].shadow),
    shadowNear: shadowsCss(GLASS_DECK_SHADOWS[mode].shadowNear),
    poolA: GLASS_DECK_STRENGTH[mode].poolA,
    needA: GLASS_DECK_STRENGTH[mode].needA,
    grainA: GLASS_DECK_STRENGTH[mode].grainA,
    blurMid: `${GLASS_BLUR.mid.px}px`,
    satMid: GLASS_BLUR.mid.saturation,
    blurNear: `${GLASS_BLUR.near.px}px`,
    satNear: GLASS_BLUR.near.saturation,
  });
  return vars;
};

/**
 * The custom properties of both themes, keyed on the `<html>` theme class the head script sets before paint
 * (light by default), so the sky and glass are right before hydration (ADR-0028 W1a). A component that still
 * carries `data-gd-mode` (until W1b) sets its own.
 */
const VARS_SCOPE: Record<GlassDeckMode, string> = {
  light: ':root,[data-gd-mode="light"]',
  dark: 'html.t_dark,[data-gd-mode="dark"]',
};

/**
 * The variables' own stylesheet, which the web coach shell draws so they are in every coach route's static HTML,
 * also where the route's sky and glass arrive later in the stream (ADR-0028 W4-shell fix). The sky and glass
 * sheets keep their copy, so each still works alone; React keeps one sheet per href.
 */
export const GD_VARS_STYLE_HREF = 'gd-vars';

export const glassDeckVarsCss = (): string =>
  GLASS_DECK_MODES.map((mode) => {
    const body = Object.entries(glassDeckVars(mode))
      .map(([name, value]) => `${name}:${value};`)
      .join('');
    return `${VARS_SCOPE[mode]}{${body}}`;
  }).join('');
