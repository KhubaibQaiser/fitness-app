import { describe, expect, it } from 'vitest';
import { docRows } from './doc-tables';
import { GD_FONT_STACK, gdFontFace as webFace } from './font-family';
import { GD_NATIVE_650_SUBSTITUTE, gdFontFace as nativeFace } from './font-family.native';
import { gdSegmentLabelStyle, gdTextStyle } from './text-style';
import { GD_TEXT_GROWTH, GD_TYPE_ROLES, gdBreakpoint } from './type-roles';

describe('stacks', () => {
  it('are the f-ui and f-display values of section 5', () => {
    expect(GD_FONT_STACK.ui).toBe(
      '"Onest", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    );
    expect(GD_FONT_STACK.display).toBe(
      '"Schibsted Grotesk", "Onest", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
    );
  });
  it('are in the doc table', () => {
    const rows = docRows('## 5.', '## 6.');
    expect(rows.get('f-ui')?.[0]).toBe(GD_FONT_STACK.ui);
    expect(rows.get('f-display')?.[0]).toBe(GD_FONT_STACK.display);
  });
});

describe('weights', () => {
  it('web takes 650 as a point on the variable axis', () => {
    expect(webFace('display', 650).fontWeight).toBe('650');
  });
  it('native names its static cuts and draws 650 at the O217 substitute, 600 by default', () => {
    expect(nativeFace('ui', 400)).toEqual({
      fontFamily: 'Onest_400Regular',
      fontWeight: undefined,
    });
    expect(nativeFace('ui', 500).fontFamily).toBe('Onest_500Medium');
    expect(GD_NATIVE_650_SUBSTITUTE).toBe(600);
    expect(nativeFace('ui', 650).fontFamily).toBe('Onest_600SemiBold');
    expect(nativeFace('display', 650).fontFamily).toBe('SchibstedGrotesk_600SemiBold');
    expect(() => nativeFace('display', 400)).toThrow(/open point 20/);
  });
});

describe('text styles', () => {
  it('phone card name is 32/39 at -.025em, desktop 40/48', () => {
    const phone = gdTextStyle('cardName', 'phone');
    expect(phone).toMatchObject({ fontSize: 32, lineHeight: 39, fontWeight: '650' });
    expect(phone.letterSpacing).toBeCloseTo(-0.8);
    expect(gdTextStyle('cardName', 'desktop')).toMatchObject({ fontSize: 40, lineHeight: 48 });
  });
  it('takes the alt weight where the doc names one, and refuses it elsewhere', () => {
    expect(gdTextStyle('segmentedLabel', 'phone').fontWeight).toBe('500');
    expect(gdTextStyle('segmentedLabel', 'phone', true).fontWeight).toBe('650');
    expect(() => gdTextStyle('body', 'phone', true)).toThrow();
  });
  it('refuses a role at a width where the doc hides it', () => {
    expect(() => gdTextStyle('weekTotal', 'phone')).toThrow(/not drawn/);
    expect(gdTextStyle('date', 'phone').fontSize).toBe(12);
    // The page header's date from 1024 (9.33, O282).
    expect(gdTextStyle('date', 'desktop').fontSize).toBe(16);
  });
  it('caps system text growth: reading 1.3, controls 1.15, big figures none', () => {
    expect(gdTextStyle('body', 'phone').maxFontSizeMultiplier).toBe(1.3);
    expect(gdTextStyle('dockLabel', 'phone').maxFontSizeMultiplier).toBe(1.15);
    for (const r of ['cardFigure', 'ringFigure', 'heroLine'] as const)
      expect(gdTextStyle(r, 'phone').maxFontSizeMultiplier).toBe(GD_TEXT_GROWTH.fixed);
  });
  it("takes the prototype's computed 24px line height for buttons, where the doc gives none", () => {
    expect(gdTextStyle('button', 'phone').lineHeight).toBe(24);
    expect(gdTextStyle('buttonTodayRow', 'phone').lineHeight).toBe(24);
  });
  it('line height 1 means the font size', () => {
    expect(gdTextStyle('tokenMore', 'desktop').lineHeight).toBe(13);
  });
  it('a label that truncates has room for descenders', () => {
    for (const role of ['segmentedLabel', 'dockLabel', 'chipLabel', 'cardName'] as const) {
      for (const bp of ['phone', 'compact', 'desktop'] as const) {
        const { fontSize, lineHeight } = gdTextStyle(role, bp);
        expect(lineHeight).toBeGreaterThanOrEqual(1.2 * fontSize);
      }
    }
  });
  it('covers every role named for Today', () => {
    expect(Object.keys(GD_TYPE_ROLES)).toEqual(
      expect.arrayContaining([
        'screenTitle',
        'date',
        'cardName',
        'cardFigure',
        'cardUnit',
        'body',
        'caption',
        'kindLabel',
        'cardBackName',
        'smallLabel',
        'segmentedLabel',
        'dockLabel',
        'ringFigure',
        'weekText',
        'tokenInitials',
        'button',
        'emptyNoteTitle',
        'emptyNoteLine',
        'heroLine',
        'dragStamp',
        'listRowName',
        'listRowStatus',
        'listRowFigure',
        'chartNotePill',
      ]),
    );
  });
});

describe('breakpoints', () => {
  it('switch at 1024 and 1280', () => {
    expect([1023, 1024, 1279, 1280].map(gdBreakpoint)).toEqual([
      'phone',
      'compact',
      'compact',
      'desktop',
    ]);
  });
});

describe("a segmented button's label (9.1)", () => {
  it('the active one is 650 in every variant, the dock too, whose row in section 5 names one weight', () => {
    expect(gdSegmentLabelStyle('dockLabel', 'phone', true)).toEqual({
      ...gdTextStyle('dockLabel', 'phone'),
      ...webFace('ui', 650),
    });
    expect(gdSegmentLabelStyle('chipLabel', 'phone', true).fontWeight).toBe('650');
  });
  it("the others keep the role's weight", () => {
    expect(gdSegmentLabelStyle('dockLabel', 'desktop', false)).toEqual(
      gdTextStyle('dockLabel', 'desktop'),
    );
  });
});
