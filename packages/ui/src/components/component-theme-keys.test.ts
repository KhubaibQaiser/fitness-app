import { describe, expect, it } from 'vitest';
import { config } from '../tamagui.config';
import { elevation, themes } from '../tokens/floodlight.generated';
import { AVATAR_HUES, avatarColors } from './avatar/avatar-color';
import { componentThemeKeys } from './component-theme-keys';
import { useSegmentRaise } from './segmented-control/use-segment-raise';
import { darken, withAlpha } from './state-layer-colours';
import { useOverlayShadow } from './use-overlay-shadow';
import { useStateLayer } from './use-state-layer';
import { useThemeColours } from './use-theme-colours';

const MODES = ['light', 'dark'] as const;
const themeKey = (mode: 'light' | 'dark', key: string): unknown => {
  const theme: unknown = Reflect.get(config.themes, mode);
  const value: unknown = Reflect.get(theme as object, key);
  return typeof value === 'object' && value !== null ? Reflect.get(value, 'val') : value;
};

describe('the kit theme keys (ADR-0028 Decision 5.3)', () => {
  it.each(MODES)('%s: the values the components computed from the mode before', (mode) => {
    const keys = componentThemeKeys(mode);
    expect(keys.stateHover).toBe(withAlpha(themes[mode].fgPrimary, 0.08));
    expect(keys.statePress).toBe(withAlpha(themes[mode].fgPrimary, 0.14));
    expect(keys.dangerHover).toBe(darken(themes[mode].statusDangerSolid, 0.12));
    expect(keys.dangerPress).toBe(darken(themes[mode].statusDangerSolid, 0.24));
    expect(keys.overlayShadow).toBe(elevation[mode].overlay);
    AVATAR_HUES.forEach((_, slot) => {
      const { bg, fg } = avatarColors(slot, mode === 'dark');
      expect(keys[`avatarBg${slot}`]).toBe(bg);
      expect(keys[`avatarFg${slot}`]).toBe(fg);
    });
  });

  it('the selected segment has the light card shadow and no shadow in dark', () => {
    expect(componentThemeKeys('light').segmentShadow).toBe('0px 1px 2px 0px rgba(22,26,32,0.06)');
    expect(componentThemeKeys('dark').segmentShadow).toBe('none');
  });

  it.each(MODES)('%s: every key is on the Tamagui theme, so it becomes a CSS variable', (mode) => {
    for (const [key, value] of Object.entries(componentThemeKeys(mode)))
      expect(themeKey(mode, key), key).toBe(value);
  });

  it('the web hooks name keys that exist, as the CSS variable or the key itself', () => {
    const keys = Object.keys(componentThemeKeys('light'));
    for (const name of Object.values(useStateLayer())) expect(keys).toContain(name);
    expect(keys).toContain(/^var\(--(\w+)\)$/.exec(useOverlayShadow())?.[1]);
    expect(keys).toContain(/^var\(--(\w+)\)$/.exec(useSegmentRaise().shadow.boxShadow)?.[1]);
    expect(useThemeColours(['gradientStart', 'track'])).toEqual({
      gradientStart: 'var(--gradientStart)',
      track: 'var(--track)',
    });
  });
});
