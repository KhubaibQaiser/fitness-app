import { describe, expect, it } from 'vitest';
import { colorAndOpacity, hexWithAlpha } from './color-mix';
import { GLASS_DECK_COLORS } from './colors';
import { GD_GOAL_LINE_MIX, gdHaloColor } from './gd-chart-maths';
import { gdErrorEdge } from './gd-form-logic';
import { GD_LIGHT_SWEEP } from './gd-form-tokens';
import { gdRowStatusLook } from './gd-list-logic';
import { KIND_LIGHT_PCM } from './kind-lights';
import { GLASS_DECK_SHADOWS, shadowsCss } from './shadows';
import { GLASS_LENS_FILL, GLASS_TINTS } from './tuning';
import { useGdColors } from './use-gd-colors';
import { gdVar, glassDeckVars } from './web-vars';

const name = (v: string) => /^var\((--gd-[a-z0-9-]+)\)$/.exec(v)?.[1] ?? '';

describe('the web colours are variables of both themes (ADR-0028 W1b)', () => {
  const colors = useGdColors();
  it('every colour is a defined variable, equal to the token of each theme', () => {
    for (const mode of ['light', 'dark'] as const) {
      const vars = glassDeckVars(mode);
      const expected = {
        ...GLASS_DECK_COLORS[mode],
        field: GLASS_TINTS[mode].field,
        g1: GLASS_TINTS[mode].g1,
        g2f: GLASS_TINTS[mode].g2f,
        g3: GLASS_TINTS[mode].g3,
        lensFill: GLASS_LENS_FILL[mode],
        pcmClear: KIND_LIGHT_PCM[mode].clear,
        ls: GD_LIGHT_SWEEP[mode].ls,
        ls0: GD_LIGHT_SWEEP[mode].ls0,
        errorEdge: gdErrorEdge(GLASS_DECK_COLORS[mode].flag),
        shadow: shadowsCss(GLASS_DECK_SHADOWS[mode].shadow),
        shadowNear: shadowsCss(GLASS_DECK_SHADOWS[mode].shadowNear),
      };
      expect(Object.keys(colors)).toEqual(Object.keys(expected));
      expect(colors).toEqual(
        Object.fromEntries(Object.keys(expected).map((key) => [key, gdVar(key)])),
      );
      for (const [key, value] of Object.entries(expected))
        expect(vars[name(gdVar(key))], `${mode} ${key}`).toBe(value);
    }
  });
  it('the sheen is its white and its alpha apart, as the SVG stop reads them', () => {
    for (const mode of ['light', 'dark'] as const) {
      const { color, opacity } = colorAndOpacity(GLASS_DECK_COLORS[mode].sheen);
      expect(glassDeckVars(mode)).toMatchObject({
        '--gd-sheen-c': color,
        '--gd-sheen-a': String(opacity),
      });
    }
  });
  it('a flag or overdue status on the lens keeps its colour in light and turns ink in dark', () => {
    expect(glassDeckVars('light')).toMatchObject({
      '--gd-status-lens-flag': GLASS_DECK_COLORS.light.flag,
      '--gd-status-lens-over': GLASS_DECK_COLORS.light.over,
    });
    expect(glassDeckVars('dark')).toMatchObject({
      '--gd-status-lens-flag': GLASS_DECK_COLORS.dark.ink,
      '--gd-status-lens-over': GLASS_DECK_COLORS.dark.ink,
    });
    expect(gdRowStatusLook('off', true, true).text).toBe('ink');
  });
  it('a variable halo is the kind colour itself; the goal line is ink-2 at 60% in each theme', () => {
    expect(gdHaloColor('var(--gd-flag)')).toBe('var(--gd-flag)');
    expect(() => gdHaloColor('red')).toThrow();
    for (const mode of ['light', 'dark'] as const)
      expect(glassDeckVars(mode)['--gd-goal-line']).toBe(
        hexWithAlpha(GLASS_DECK_COLORS[mode].ink2, GD_GOAL_LINE_MIX),
      );
  });
});
