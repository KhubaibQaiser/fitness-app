import { GLASS_DECK_COLORS } from './colors';
import { GLASS_DECK_STRENGTH, KIND_LIGHT_PCM } from './kind-lights';
import { GLASS_DECK_MODES, type GlassDeckMode } from './mode';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_BLUR, GLASS_SOLID, GLASS_TINTS } from './tuning';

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
  const put = (group: string, entries: Readonly<Record<string, string | number>>) => {
    for (const [name, value] of Object.entries(entries))
      vars[`--gd-${group}${kebab(name)}`] = String(value);
  };
  put('', GLASS_DECK_COLORS[mode]);
  put('', GLASS_TINTS[mode]);
  put('pcm-', KIND_LIGHT_PCM[mode]);
  put('', {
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

export const glassDeckVarsCss = (): string =>
  GLASS_DECK_MODES.map((mode) => {
    const body = Object.entries(glassDeckVars(mode))
      .map(([name, value]) => `${name}:${value};`)
      .join('');
    return `${VARS_SCOPE[mode]}{${body}}`;
  }).join('');
