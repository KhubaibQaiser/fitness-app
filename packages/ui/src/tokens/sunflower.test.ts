import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../../../../infra/tenants/pilot.json';
// F5a: the primary button wraps its styled face, which carries the static style.
import { PrimaryButtonFace as PrimaryButton } from '../components/primary-button/components/primary-button-face';
import { COMPILED_BRAND } from '../theme/tenant-brand';
import { deriveBrandTheme } from './brand-theme';
import { contrast } from './contrast';
import { themes } from './floodlight.generated';

// ADR-0019 decision 3 states the Sunflower values; F1 requirement 6 has this test hold the code to them.
const adr = readFileSync(
  new URL('../../../../docs/adr/0019-floodlight-tokens-and-glass.md', import.meta.url),
  'utf8',
);
const decision = adr.split('\n').find((line) => line.startsWith('3. **Brand: Sunflower')) ?? '';
const grab = (pattern: RegExp) => {
  const match = pattern.exec(decision);
  if (!match) throw new Error(`ADR-0019 decision 3 has no match for ${pattern}`);
  return match.slice(1);
};
const HEX = '`(#[0-9A-F]{6})`';
const [brand] = grab(new RegExp(`^3\\. \\*\\*Brand: Sunflower ${HEX}`));
const [fill, ink, inkRatio] = grab(
  new RegExp(`action fill ${HEX} with ink label ${HEX} \\(([\\d.]+):1\\)`),
);
const [lightText, lightTextRatio] = grab(new RegExp(`light text-safe ${HEX} \\(([\\d.]+):1\\)`));
const [lightWash] = grab(new RegExp(`light wash ${HEX}`));
const [darkText] = grab(new RegExp(`dark text ${HEX}`));

describe('Sunflower, the GymOS default and pilot brand (ADR-0019 decision 3, rulings R3)', () => {
  it('is the pilot tenant brand and the compiled default', () => {
    expect(manifest.branding.colors.primary).toBe('#FACC15');
    expect(COMPILED_BRAND).toBe('#FACC15');
    expect(brand).toBe(COMPILED_BRAND);
  });

  const { light, dark } = deriveBrandTheme(COMPILED_BRAND).modes;

  it('fills actions with the brand and an ink label at 11:1 or more', () => {
    expect(light.fill).toBe(fill);
    expect(dark.fill).toBe(fill);
    expect(light.on).toBe(ink);
    expect(ink).toBe(themes.light.fgPrimary);
    expect(contrast(light.on, light.fill)).toBeGreaterThanOrEqual(11);
    expect(contrast(light.on, light.fill).toFixed(1)).toBe(inkRatio);
  });

  it('gives light mode the text-safe tone at 4.5:1 or more on the surface', () => {
    expect(light.text).toBe(lightText);
    expect(contrast(light.text, themes.light.bgSurface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(light.text, themes.light.bgSurface).toFixed(2)).toBe(lightTextRatio);
  });

  it('uses the approved light wash (rulings O52) and the brand itself as dark text', () => {
    expect(light.wash).toBe(lightWash);
    expect(lightWash).toBe('#FCEEC3');
    expect(dark.text).toBe(darkText);
    // Rulings O96 adds bg.hover to the wash text tone's check; Sunflower's tones stay as they were.
    expect([light.washText, dark.washText]).toEqual(['#836900', '#FACC15']);
  });

  it('requires the 1px border on light surfaces only', () => {
    expect(decision).toContain('filled actions on light surfaces carry a 1px border');
    expect(light.border).toBe(true);
    expect(dark.border).toBe(false);
  });

  // Rulings O69. The action border is the text-safe tone where the flag is set and the fill elsewhere.
  it("draws the border on today's primary button", () => {
    expect(PrimaryButton.staticConfig.defaultProps).toMatchObject({
      borderWidth: 1,
      borderColor: 'actionBorder',
    });
  });
});
