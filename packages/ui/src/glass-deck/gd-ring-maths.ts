import { segmentDurations } from './gd-keyframes';

/** The week ring (shared design.md section 9.5). `gd-ring-maths.test.ts` compares every number with the doc. */
export type GdRingSize = 'small' | 'header' | 'medium' | 'large' | 'heroPhone' | 'heroDesktop';

/** The circle: `r = 19` in a `0 0 44 44` box, so the circle's circumference in box units. */
export const GD_RING_BOX = 44;
export const GD_RING_RADIUS = 19;
export const GD_RING_CIRCUMFERENCE = 2 * Math.PI * GD_RING_RADIUS;

type Fixed = {
  kind: 'fixed';
  diameter: number;
  stroke: number;
  figure: readonly [number, number, number];
  tracking: number;
};
type Hero = {
  kind: 'hero';
  maxDiameter: number;
  stroke: number;
  figureRatio: number;
  tracking: number;
};

/** `figure` is the size for one or two characters, three digits and "1.0k" (the doc's own numbers, see the test). */
export const GD_RING_SIZES: Record<Exclude<GdRingSize, 'heroPhone' | 'heroDesktop'>, Fixed> &
  Record<'heroPhone' | 'heroDesktop', Hero> = {
  small: { kind: 'fixed', diameter: 44, stroke: 3, figure: [16, 13, 11], tracking: 0 },
  /** Beside the desktop title while Today has two panes (1024 to 1167; Today design.md 2.5). */
  header: { kind: 'fixed', diameter: 52, stroke: 3, figure: [20, 16, 13], tracking: 0 },
  medium: { kind: 'fixed', diameter: 88, stroke: 3, figure: [40, 32, 28], tracking: -0.03 },
  large: { kind: 'fixed', diameter: 120, stroke: 3, figure: [56, 45, 38], tracking: -0.03 },
  heroPhone: { kind: 'hero', maxDiameter: 208, stroke: 1.1, figureRatio: 0.365, tracking: -0.03 },
  heroDesktop: { kind: 'hero', maxDiameter: 224, stroke: 1.1, figureRatio: 0.464, tracking: -0.03 },
};

/** The hero ring is `min(max, 26dvh)`. */
export const GD_HERO_VIEWPORT_SHARE = 0.26;
/** The hero figure is raised by this share of the ring. */
export const GD_HERO_FIGURE_RAISE = 0.1;
/** Hero figure scale for three digits and "1.0k" (the phone's 13/16 and 11/16 as the doc rounds them). */
export const GD_HERO_DIGIT_SCALE = { three: 0.81, thousands: 0.69 } as const;

export const gdRingDiameter = (size: GdRingSize, viewportHeight: number): number => {
  const s = GD_RING_SIZES[size];
  return s.kind === 'fixed'
    ? s.diameter
    : Math.min(s.maxDiameter, GD_HERO_VIEWPORT_SHARE * viewportHeight);
};

/** Drawn stroke in px: the 44-unit stroke scaled by the diameter. */
export const gdRingStroke = (size: GdRingSize, diameter: number): number =>
  (GD_RING_SIZES[size].stroke * diameter) / GD_RING_BOX;

/** The figure's text: whole numbers to 999, then thousands with one decimal ("1.0k"). Cut, not rounded, so it never overstates. */
export const gdRingFigureText = (done: number): string => {
  if (!Number.isInteger(done) || done < 0) throw new Error(`gdRingFigureText: bad count ${done}`);
  return done < 1000 ? String(done) : `${(Math.floor(done / 100) / 10).toFixed(1)}k`;
};

/** The digit rule's tier of a figure text: 0 for one or two characters, 1 for three digits, 2 for "1.0k". */
export const gdFigureTier = (text: string): 0 | 1 | 2 =>
  text.endsWith('k') ? 2 : text.length >= 3 ? 1 : 0;

/** Figure size in px and tracking in em for a ring and its text. */
export const gdRingFigure = (size: GdRingSize, text: string, diameter: number) => {
  const s = GD_RING_SIZES[size];
  const tier = gdFigureTier(text);
  if (s.kind === 'fixed')
    // Only the phone ring's smaller figures, and the header ring's, tighten to -.02em (O181, Today 2.5).
    return {
      fontSize: s.figure[tier],
      tracking: (size === 'small' || size === 'header') && tier > 0 ? -0.02 : s.tracking,
    };
  const full = diameter * s.figureRatio;
  return {
    fontSize:
      tier === 0
        ? full
        : full * (tier === 1 ? GD_HERO_DIGIT_SCALE.three : GD_HERO_DIGIT_SCALE.thousands),
    tracking: s.tracking,
  };
};

/** The doc's dash offset in `pathLength = 100` units; a total of 0 is an empty ring. */
export const gdArcOffset = (done: number, total: number): number => {
  if (done < 0 || total < 0) throw new Error(`gdArcOffset: bad counts ${done} of ${total}`);
  return total === 0 ? 100 : 100 - (100 * Math.min(done, total)) / total;
};

/** The dash array: 100, or 102 on a full ring so it closes without a seam. */
export const gdArcDash = (done: number, total: number): 100 | 102 =>
  total > 0 && done >= total ? 102 : 100;

/** The same arc in the box's own units (react-native-svg has no `pathLength`): dash array and offset along the circle. */
export const gdArcInBoxUnits = (done: number, total: number) => ({
  dash: (gdArcDash(done, total) / 100) * GD_RING_CIRCUMFERENCE,
  offset: (gdArcOffset(done, total) / 100) * GD_RING_CIRCUMFERENCE,
});

export const gdRingLabel = (done: number, total: number): string =>
  `${done} of ${total} check-ins done this week`;

/** Motion (9.5): arc 620 ms, stroke width 390 ms, bump and bloom per segment. */
export const GD_RING_MOTION = {
  arcMs: 620,
  strokeMs: 390,
  bump: { scale: 1.16, offsets: [0, 0.35, 1], ms: 460 },
  bloom: { peak: 0.85, offsets: [0, 0.25, 1], ms: 900 },
  heroBump: { scale: 1.04, offsets: [0, 0.3, 1], ms: 700 },
  heroBloom: { peak: 0.85, offsets: [0, 0.25, 1], ms: 1400 },
  /** The bloom disc is the ring's box grown by 70% on every side. */
  bloomInset: 0.7,
} as const;

export const gdRingSegments = (hero: boolean) => {
  const m = GD_RING_MOTION;
  const bump = hero ? m.heroBump : m.bump;
  const bloom = hero ? m.heroBloom : m.bloom;
  return {
    bump: segmentDurations(bump.ms, bump.offsets).map(Math.round),
    bloom: segmentDurations(bloom.ms, bloom.offsets).map(Math.round),
  };
};
