import { describe, expect, it } from 'vitest';
import { colorAndOpacity, hexToRgb, mixWithWhite, rgbString } from './color-mix';
import { KIND_LIGHT_PC, KIND_LIGHT_PCM, LIGHT_MIX } from './kind-lights';

describe('pcm', () => {
  it.each(['light', 'dark'] as const)(
    '%s constants are the white mix of each kind light',
    (mode) => {
      for (const [kind, pc] of Object.entries(KIND_LIGHT_PC)) {
        expect(KIND_LIGHT_PCM[mode], kind).toHaveProperty(
          kind,
          rgbString(mixWithWhite(hexToRgb(pc), LIGHT_MIX[mode])),
        );
      }
    },
  );
  it('mixes each channel as pc * lm + 255 * (1 - lm)', () => {
    expect(mixWithWhite([0, 100, 255], 0.5)).toEqual([127.5, 177.5, 255]);
  });
  it('rejects a bad lm and a bad hex', () => {
    expect(() => mixWithWhite([0, 0, 0], 1.2)).toThrow();
    expect(() => hexToRgb('#fff')).toThrow();
  });
});

describe('colorAndOpacity', () => {
  it('splits rgba and rgb, and throws on anything else', () => {
    expect(colorAndOpacity('rgba(255,255,255,.58)')).toEqual({
      color: 'rgb(255,255,255)',
      opacity: 0.58,
    });
    expect(colorAndOpacity('rgb(1,2,3)')).toEqual({ color: 'rgb(1,2,3)', opacity: 1 });
    expect(() => colorAndOpacity('#fff')).toThrow();
  });
});
