import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TYPE_ROLES, TYPE_SCALE, urduMetrics, type TypePlatform } from './type-scale';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const json: unknown = JSON.parse(
  readFileSync(
    new URL('../../../../docs/revamp/reference/tokens.floodlight.json', import.meta.url),
    'utf8',
  ),
);
if (!isRecord(json) || !isRecord(json.typography)) {
  throw new Error('The token JSON needs a typography object');
}

const roles = Object.entries(json.typography).filter(
  ([key]) => !key.startsWith('$') && key !== 'locale',
);
const platforms: readonly TypePlatform[] = ['desktop', 'phone', 'ios', 'android'];

const pair = (text: unknown) => {
  const match = /(\d+)\/(\d+)/.exec(String(text));
  if (match === null) throw new Error(`no size/line height in "${String(text)}"`);
  return [Number(match[1]), Number(match[2])];
};

describe('type scale', () => {
  it('has exactly the token set roles', () => {
    expect([...TYPE_ROLES].sort()).toEqual(roles.map(([key]) => key).sort());
  });

  it.each(roles)('%s matches the token JSON on every platform', (key, role) => {
    const name = TYPE_ROLES.find((roleName) => roleName === key);
    if (name === undefined || !isRecord(role)) {
      throw new Error(`Invalid typography role in token JSON: ${key}`);
    }
    const spec = TYPE_SCALE[name];
    for (const platform of platforms) {
      expect(spec[platform], platform).toEqual(pair(role[platform]));
    }
    expect(spec.weight).toBe(String(role.weight));
    expect(spec.width).toBe(role.width);
    expect(spec.tabular === true).toBe(role.numeric === 'tabular');
    expect(spec.face).toBe(String(role.family).includes('display') ? 'display' : 'ui');
    const rawTracking = role.tracking;
    if (
      rawTracking !== undefined &&
      typeof rawTracking !== 'number' &&
      typeof rawTracking !== 'string'
    ) {
      throw new Error(`Invalid tracking in token JSON: ${key}`);
    }
    const tracking = rawTracking === undefined ? undefined : Number.parseFloat(String(rawTracking));
    expect(spec.tracking).toBe(tracking);
    const cap = /maxFontSizeMultiplier ([\d.]+)/.exec(String(role.ios));
    expect(spec.maxScale).toBe(cap ? Number(cap[1]) : undefined);
  });

  it('keeps phone web inputs at 16 px so iOS Safari does not zoom', () => {
    expect(TYPE_SCALE.input.phone[0]).toBe(16);
  });

  it('gives web text in the mono family tabular figures', () => {
    const css = readFileSync(new URL('./fonts.web.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.font_mono\s*\{[^}]*font-variant-numeric:\s*tabular-nums/);
  });
});

describe('Urdu metrics', () => {
  it('adds 1 px on desktop and 2 px elsewhere, with the per-script line height', () => {
    const cases = [
      ['body', 'desktop', 'nastaliq', 15, '30px'],
      ['body', 'ios', 'nastaliq', 19, '38px'],
      ['title', 'phone', 'nastaliq', 20, '36px'],
      ['label', 'android', 'naskh', 16, '26px'],
    ] as const;
    for (const [role, platform, family, fontSize, lineHeight] of cases) {
      expect(urduMetrics(role, platform)).toEqual({ family, fontSize, lineHeight });
    }
    // A px string, not a bare number: Tamagui 3 on native would multiply a number by the font size.
    expect(urduMetrics('chip', 'phone')).toEqual({
      family: 'naskh',
      fontSize: 14,
      lineHeight: '21px',
    });
  });
});
