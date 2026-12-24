/**
 * The type roles of shared design.md section 5 that Today and its shared parts use. Sizes and line
 * heights are the doc's CSS values (half-leading); how React Native reproduces the measured boxes is
 * open point 21 and not built here. Letter spacing is in em, as the doc writes it.
 */

export type GdFace = 'ui' | 'display';
/** Only three weights are used. 650 is a point on the variable fonts' axis (web); native has no cut for it. */
export type GdFontWeight = 400 | 500 | 650;

/** What a font face resolves to on one platform. `fontWeight` is absent when the face name is the weight. */
export type GdFontFace = { fontFamily: string; fontWeight: string | undefined };

/** Layout widths that change type: phone below 1024, compact desktop 1024 to 1279, desktop 1280 up. */
export type GdBreakpoint = 'phone' | 'compact' | 'desktop';

export const GD_COMPACT_MIN_PX = 1024;
export const GD_DESKTOP_MIN_PX = 1280;

export const gdBreakpoint = (width: number): GdBreakpoint =>
  width >= GD_DESKTOP_MIN_PX ? 'desktop' : width >= GD_COMPACT_MIN_PX ? 'compact' : 'phone';

/**
 * How far system text size may grow a role (ruled, O200; proposed defaults): reading text up to 1.3,
 * text inside fixed-height controls up to 1.15, big figures not at all.
 */
export const GD_TEXT_GROWTH = { reading: 1.3, control: 1.15, fixed: 1 } as const;
export type GdTextGrowth = keyof typeof GD_TEXT_GROWTH;

/** Size and line height in px. `line` null: the doc gives no line height (see build-log.md). */
export type GdMetric = { readonly size: number; readonly line: number | null };

type PerBreakpoint<T> = Readonly<Record<GdBreakpoint, T>>;

export type GdRoleSpec = {
  readonly face: GdFace;
  readonly weight: GdFontWeight;
  /** The weight of the variant the doc names beside the role (on, primary, current, in a status colour). */
  readonly weightAlt?: GdFontWeight;
  /** Per width; `null` where the doc hides the role or says n/a. */
  readonly metric: PerBreakpoint<GdMetric | null>;
  /** Letter spacing in em per width (0 unless the doc says otherwise). */
  readonly tracking: PerBreakpoint<number>;
  readonly growth: GdTextGrowth;
};

const same = <T>(value: T): PerBreakpoint<T> => ({ phone: value, compact: value, desktop: value });
const m = (size: number, line: number | null): GdMetric => ({ size, line });
/** "Line height 1": the line box is the font size. Not for words that truncate: web clips them to it. */
const m1 = (size: number): GdMetric => m(size, size);
/** A truncating line clips at its line box, so it needs room for descenders: the "normal" line height (owner, 2026-12-23). */
export const gdClippedLine = (size: number): number => Math.ceil(size * 1.2);
const mc = (size: number): GdMetric => m(size, gdClippedLine(size));

export const GD_TYPE_ROLES = {
  /** From 1024 it is the page header's title, 48/52 (9.33, O282). */
  screenTitle: {
    face: 'display',
    weight: 650,
    metric: { phone: m(24, 28), compact: m(48, 52), desktop: m(48, 52) },
    tracking: { phone: -0.02, compact: -0.03, desktop: -0.03 },
    growth: 'reading',
  },
  date: {
    face: 'ui',
    weight: 400,
    metric: { phone: m(12, 16), compact: m(16, 24), desktop: m(16, 24) },
    tracking: same(0),
    growth: 'reading',
  },
  cardName: {
    face: 'display',
    weight: 650,
    metric: { phone: mc(32), compact: mc(32), desktop: mc(40) },
    tracking: same(-0.025),
    growth: 'reading',
  },
  /** A short card, phone only. */
  cardNameShort: {
    face: 'display',
    weight: 650,
    metric: { phone: m(24, 28), compact: null, desktop: null },
    tracking: same(-0.025),
    growth: 'reading',
  },
  cardFigure: {
    face: 'display',
    weight: 650,
    metric: { phone: m(48, 48), compact: m(48, 48), desktop: m(56, 56) },
    tracking: same(-0.03),
    growth: 'fixed',
  },
  /** A short card, phone only. */
  cardFigureShort: {
    face: 'display',
    weight: 650,
    metric: { phone: m(40, 40), compact: null, desktop: null },
    tracking: same(-0.03),
    growth: 'fixed',
  },
  cardUnit: {
    face: 'display',
    weight: 650,
    metric: same(m(20, 24)),
    tracking: same(0),
    growth: 'fixed',
  },
  body: {
    face: 'ui',
    weight: 400,
    metric: same(m(16, 24)),
    tracking: same(0),
    growth: 'reading',
  },
  caption: {
    face: 'ui',
    weight: 400,
    metric: same(m(14, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  kindLabel: {
    face: 'ui',
    weight: 650,
    metric: same(m(14, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  /** The name on the card back, phone only. */
  cardBackName: {
    face: 'display',
    weight: 650,
    metric: { phone: m(16, 20), compact: null, desktop: null },
    tracking: same(-0.01),
    growth: 'reading',
  },
  /** Chart, well heading, chip, timeline date. */
  smallLabel: {
    face: 'ui',
    weight: 500,
    metric: same(m(12, 16)),
    tracking: same(0),
    growth: 'reading',
  },
  /** 650 when on. */
  segmentedLabel: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: { phone: mc(14), compact: mc(13), desktop: mc(14) },
    tracking: same(0),
    growth: 'control',
  },
  /** The phone filter tabs, 650 when on. */
  filterTabLabel: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: { phone: mc(13), compact: null, desktop: null },
    tracking: same(0),
    growth: 'control',
  },
  dockLabel: {
    face: 'ui',
    weight: 500,
    metric: same(mc(12)),
    tracking: same(0),
    growth: 'control',
  },
  /** 44 px ring on the phone, 88 compact, 120 desktop. */
  ringFigure: {
    face: 'display',
    weight: 650,
    metric: { phone: m1(16), compact: m1(40), desktop: m1(56) },
    tracking: { phone: 0, compact: -0.03, desktop: -0.03 },
    growth: 'fixed',
  },
  weekText: {
    face: 'ui',
    weight: 400,
    metric: { phone: m(12, 16), compact: m(14, 20), desktop: m(14, 20) },
    tracking: same(0),
    growth: 'reading',
  },
  /** The total beside the ring, compact and desktop. */
  weekTotal: {
    face: 'display',
    weight: 650,
    metric: { phone: null, compact: m(20, 24), desktop: m(20, 24) },
    tracking: same(0),
    growth: 'reading',
  },
  tokenInitials: {
    face: 'display',
    weight: 650,
    metric: same(m1(14)),
    tracking: same(0.02),
    growth: 'control',
  },
  /** The "+N" token. */
  tokenMore: {
    face: 'display',
    weight: 650,
    metric: same(m1(13)),
    tracking: same(0.02),
    growth: 'control',
  },
  /** 500, primary 650; 16 everywhere except the phone Today row. The doc gives no line height; the prototype's buttons compute 24px (inherited from body), so 24 (build-log section 1). */
  button: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: same(m(16, 24)),
    tracking: same(0),
    growth: 'control',
  },
  /** The phone Today row's buttons, 15. */
  buttonTodayRow: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: { phone: m(15, 24), compact: null, desktop: null },
    tracking: same(0),
    growth: 'control',
  },
  emptyNoteTitle: {
    face: 'display',
    weight: 650,
    metric: same(m(22, 28)),
    tracking: same(-0.02),
    growth: 'reading',
  },
  emptyNoteLine: {
    face: 'ui',
    weight: 400,
    metric: same(m(15, 22)),
    tracking: same(0),
    growth: 'reading',
  },
  heroLine: {
    face: 'display',
    weight: 650,
    metric: same(m(20, 28)),
    tracking: same(-0.015),
    growth: 'fixed',
  },
  /** The hero's second sentence. */
  heroLineSecond: {
    face: 'ui',
    weight: 400,
    metric: same(m(16, 28)),
    tracking: same(0),
    growth: 'fixed',
  },
  dragStamp: {
    face: 'ui',
    weight: 650,
    metric: same(m(16, 20)),
    tracking: same(0),
    growth: 'control',
  },
  /** One line, ellipsis; 650 for the current row. */
  listRowName: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: same(m(16, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  /** One line, ellipsis; 500 in the red flag and overdue colours. */
  listRowStatus: {
    face: 'ui',
    weight: 400,
    weightAlt: 500,
    metric: same(m(14, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  /** "19 d": normal figures, no tabular figures (O200). */
  listRowFigure: {
    face: 'ui',
    weight: 500,
    metric: same(m(14, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  chartNotePill: {
    face: 'ui',
    weight: 400,
    metric: same(m(13, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  /** The label inside a field well, 12/16 500 (9.11). */
  fieldLabel: {
    face: 'ui',
    weight: 500,
    metric: same(m(12, 16)),
    tracking: same(0),
    growth: 'reading',
  },
  /** The field's value and placeholder, 16/24 400 (9.11). */
  fieldValue: {
    face: 'ui',
    weight: 400,
    metric: same(m(16, 24)),
    tracking: same(0),
    growth: 'reading',
  },
  fieldHelper: {
    face: 'ui',
    weight: 400,
    metric: same(m(12, 16)),
    tracking: same(0),
    growth: 'reading',
  },
  fieldError: {
    face: 'ui',
    weight: 500,
    metric: same(m(14, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  /** A digit in a code cell, 24/28 display 650 (9.13). The cell is fixed height, so it grows like a control. */
  codeDigit: {
    face: 'display',
    weight: 650,
    metric: same(m(24, 28)),
    tracking: same(0),
    growth: 'control',
  },
  /** The search key cap "/", 500 13/1, drawn on desktop only (9.17). */
  searchKeyCap: {
    face: 'ui',
    weight: 500,
    metric: { phone: null, compact: m1(13), desktop: m1(13) },
    tracking: same(0),
    growth: 'fixed',
  },
  /** A chip in the search plate, 500 (650 on), 13 on the phone, 14 from 1280 (9.17). */
  chipLabel: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: { phone: mc(13), compact: mc(13), desktop: mc(14) },
    tracking: same(0),
    growth: 'control',
  },
  /** The scrubber's bubble, 650 14/17 (9.19). */
  scrubberBubble: {
    face: 'ui',
    weight: 650,
    metric: same(mc(14)),
    tracking: same(0),
    growth: 'control',
  },
  /** The sheet's title, 24/28 display 650 (9.6). */
  sheetTitle: {
    face: 'display',
    weight: 650,
    metric: same(m(24, 28)),
    tracking: same(-0.02),
    growth: 'reading',
  },
  smallInitials: {
    face: 'display',
    weight: 650,
    metric: same(m1(11)),
    tracking: same(0.02),
    growth: 'control',
  },
  toastText: {
    face: 'ui',
    weight: 500,
    weightAlt: 650,
    metric: same(m(15, 20)),
    tracking: same(0),
    growth: 'reading',
  },
  toastDetail: {
    face: 'ui',
    weight: 400,
    metric: same(m(13, 18)),
    tracking: same(0),
    growth: 'reading',
  },
} as const satisfies Record<string, GdRoleSpec>;

export type GdTypeRole = keyof typeof GD_TYPE_ROLES;

export type GdTextStyle = {
  fontFamily: string;
  fontWeight: string | undefined;
  fontSize: number;
  lineHeight: number | undefined;
  /** In px, as React Native takes it. */
  letterSpacing: number;
  /** React Native's cap on system text size growth. */
  maxFontSizeMultiplier: number;
};
