import { describe, expect, it } from 'vitest';
import {
  GLASS_SURFACES,
  glassBlurPx,
  glassPaint,
  isSolidUnder,
  MAX_GLASS_LAYERS,
  resolveGlassLook,
  tierOf,
  type GlassOverlay,
  type GlassSignals,
  type GlassSurfaceKind,
} from './rules';

const NONE: GlassSignals = {
  reduceTransparency: false,
  highContrast: false,
  solidBars: false,
  blurUnavailable: false,
  underOverlay: false,
};

describe('allowed surfaces (F3 requirement 2)', () => {
  it('is chrome only: top bar, tab bar, sticky header, sheet and the palette scrim', () => {
    expect([...GLASS_SURFACES].sort()).toEqual(
      ['paletteScrim', 'sheet', 'stickyHeader', 'tabBar', 'topBar'].sort(),
    );
  });

  it('puts each surface on its tier', () => {
    expect(GLASS_SURFACES.map((s) => [s, tierOf(s)])).toEqual([
      ['topBar', 'chrome'],
      ['tabBar', 'chrome'],
      ['stickyHeader', 'chrome'],
      ['sheet', 'sheet'],
      ['paletteScrim', 'scrim'],
    ]);
  });
});

describe('the look (F3 requirement 5)', () => {
  it('is glass only when nothing asks for solid', () => {
    expect(resolveGlassLook(NONE)).toBe('glass');
  });

  it.each(['reduceTransparency', 'solidBars', 'blurUnavailable', 'underOverlay'] as const)(
    'turns solid on %s',
    (signal) => {
      expect(resolveGlassLook({ ...NONE, [signal]: true })).toBe('solid');
    },
  );

  it('turns high contrast on its own and over every other signal', () => {
    expect(resolveGlassLook({ ...NONE, highContrast: true })).toBe('contrast');
    expect(
      resolveGlassLook({
        reduceTransparency: true,
        highContrast: true,
        solidBars: true,
        blurUnavailable: true,
        underOverlay: true,
      }),
    ).toBe('contrast');
  });
});

describe('paint per tier and look (O55)', () => {
  it('uses the token tints on glass', () => {
    expect(glassPaint('chrome', 'glass')).toEqual({ fill: 'glassChrome', edge: 'glassBorder' });
    expect(glassPaint('sheet', 'glass')).toEqual({ fill: 'glassSheet', edge: 'glassBorder' });
  });

  it('uses glass.fallback with border.subtle when solid, border.controlStrong in high contrast', () => {
    for (const tier of ['chrome', 'sheet'] as const) {
      expect(glassPaint(tier, 'solid')).toEqual({ fill: 'glassFallback', edge: 'borderSubtle' });
      expect(glassPaint(tier, 'contrast')).toEqual({
        fill: 'glassFallback',
        edge: 'borderControlStrong',
      });
    }
  });

  it('keeps the scrim a scrim: it dims, it never turns into an opaque page', () => {
    for (const look of ['glass', 'solid', 'contrast'] as const)
      expect(glassPaint('scrim', look)).toEqual({ fill: 'scrim', edge: null });
  });
});

describe('blur budget (F3 requirement 3, O52)', () => {
  it.each(['light', 'dark'] as const)('%s: chrome and the scrim blur 20 px at every width', (m) => {
    for (const width of [390, 743, 744, 1440]) {
      expect(glassBlurPx('chrome', width, m)).toBe(20);
      expect(glassBlurPx('scrim', width, m)).toBe(20);
    }
  });

  it.each(['light', 'dark'] as const)(
    '%s: the sheet is 20 px below 744 px, 32 px from 744',
    (m) => {
      expect(glassBlurPx('sheet', 390, m)).toBe(20);
      expect(glassBlurPx('sheet', 743.98, m)).toBe(20);
      expect(glassBlurPx('sheet', 744, m)).toBe(32);
      expect(glassBlurPx('sheet', 1440, m)).toBe(32);
    },
  );
});

describe('layer budget (F3 requirement 3, O52)', () => {
  const glassLayers = (surfaces: GlassSurfaceKind[], overlay: GlassOverlay) =>
    surfaces.filter((s) => !isSolidUnder(s, overlay));

  it('turns the tab bar (and a top bar) solid under an open sheet, and keeps the sticky header glass', () => {
    expect(isSolidUnder('tabBar', 'sheet')).toBe(true);
    expect(isSolidUnder('topBar', 'sheet')).toBe(true);
    expect(isSolidUnder('stickyHeader', 'sheet')).toBe(false);
    expect(isSolidUnder('sheet', 'sheet')).toBe(false);
  });

  it('keeps the top bar glass beside the web side sheet, which has no scrim', () => {
    expect(isSolidUnder('topBar', 'sideSheet')).toBe(false);
    expect(isSolidUnder('sheet', 'sideSheet')).toBe(false);
  });

  it('turns everything under the palette scrim solid', () => {
    for (const s of GLASS_SURFACES) expect(isSolidUnder(s, 'palette')).toBe(s !== 'paletteScrim');
  });

  it('changes nothing with no overlay open', () => {
    for (const s of GLASS_SURFACES) expect(isSolidUnder(s, 'none')).toBe(false);
  });

  it.each([
    ['client list', ['topBar', 'tabBar'], 'none'],
    ['client hub', ['stickyHeader', 'tabBar'], 'none'],
    ['hub with a sheet', ['stickyHeader', 'tabBar', 'sheet'], 'sheet'],
    ['list with a sheet', ['topBar', 'tabBar', 'sheet'], 'sheet'],
    ['web side sheet', ['topBar', 'sheet'], 'sideSheet'],
    ['command palette', ['topBar', 'tabBar', 'paletteScrim'], 'palette'],
  ] as const)('%s keeps to the two-layer budget', (_name, surfaces, overlay) => {
    expect(glassLayers([...surfaces], overlay).length).toBeLessThanOrEqual(MAX_GLASS_LAYERS);
  });
});
