import { mixWithWhite, rgbString, type Rgb } from './color-mix';
import { LIGHT_MIX } from './kind-lights';
import type { GlassDeckMode } from './mode';

/**
 * The sky's pure maths (shared design.md section 3): where the two pools of light stand and what colour
 * they are at an hour of the day. No React, so it is tested on its own.
 */

/** The prototype reads the device clock once, clamped to 5 to 22 hours. */
export const SKY_HOUR_MIN = 5;
export const SKY_HOUR_MAX = 22;

/** The box holding the pools overhangs the screen by this much on every side (`inset:-48px`). */
export const SKY_OVERHANG_PX = 48;

export const clampHour = (hour: number): number =>
  Math.min(SKY_HOUR_MAX, Math.max(SKY_HOUR_MIN, hour));

/** The hour on the device clock, minutes as a fraction. */
export const hourOfDay = (date: Date): number => date.getHours() + date.getMinutes() / 60;

export type SkyPoint = { x: number; y: number };

/**
 * The sun pool rides a quadratic curve across the top, `p0 = (-.12w, .46h)`, `p1 = (.5w, .02h)`,
 * `p2 = (1.12w, .46h)`. The cool pool stands at `(w - x, .92h)`. Positions are within the screen; the
 * overhang offset is added by the renderer (`SKY_OVERHANG_PX`), as the doc says both positions add 48 px.
 */
export const poolPlaces = (
  hour: number,
  w: number,
  h: number,
): { sun: SkyPoint; cool: SkyPoint } => {
  const u = (clampHour(hour) - SKY_HOUR_MIN) / (SKY_HOUR_MAX - SKY_HOUR_MIN);
  const a = (1 - u) * (1 - u);
  const b = 2 * u * (1 - u);
  const c = u * u;
  const x = a * (-0.12 * w) + b * (0.5 * w) + c * (1.12 * w);
  const y = a * (0.46 * h) + b * (0.02 * h) + c * (0.46 * h);
  return { sun: { x, y }, cool: { x: w - x, y: 0.92 * h } };
};

type Key = { hour: number; sun: Rgb; cool: Rgb };

/** The table of section 3: keys at 5, 13, 20 and 22 hours. */
export const SKY_KEYS: readonly Key[] = [
  { hour: 5, sun: [255, 157, 108], cool: [58, 167, 184] },
  { hour: 13, sun: [255, 210, 122], cool: [53, 201, 181] },
  { hour: 20, sun: [255, 111, 60], cool: [29, 111, 147] },
  { hour: 22, sun: [255, 111, 60], cool: [29, 111, 147] },
];

const lerp = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/**
 * Linear interpolation, channel by channel, between the keys either side of the hour. Rounded to whole
 * channels before the white mix, as the prototype does.
 */
export const poolRgb = (hour: number): { sun: Rgb; cool: Rgb } => {
  const hr = clampHour(hour);
  const hi = SKY_KEYS.findIndex((k) => k.hour >= hr);
  const next = SKY_KEYS[hi];
  const prev = SKY_KEYS[Math.max(hi - 1, 0)];
  if (next === undefined || prev === undefined) throw new Error(`poolRgb: no sky key for ${hr}`);
  const t = next.hour === prev.hour ? 0 : (hr - prev.hour) / (next.hour - prev.hour);
  return { sun: lerp(prev.sun, next.sun, t), cool: lerp(prev.cool, next.cool, t) };
};

/** Each pool colour mixed with white by `lm` (section 2.4), as the colour the pool is drawn in. */
export const poolColors = (hour: number, mode: GlassDeckMode): { sun: string; cool: string } => {
  const { sun, cool } = poolRgb(hour);
  const lm = LIGHT_MIX[mode];
  return { sun: rgbString(mixWithWhite(sun, lm)), cool: rgbString(mixWithWhite(cool, lm)) };
};

/** The pools' drift (section 3, "How it moves"): transform only, forever, alternating. */
export const SKY_DRIFT = {
  sun: { seconds: 46, toX: 5, toY: 3, scale: 1.06 },
  cool: { seconds: 58, toX: -6, toY: -4, scale: 0.95 },
} as const;

/** A pool is a circle `120vmax` across, so its radius is `60vmax`. */
export const poolRadiusPx = (w: number, h: number): number => 0.6 * Math.max(w, h);

/**
 * Native: a pool's gradient is drawn this many points a side and scaled up to `radius * 2` by a transform,
 * so iOS fills a small bitmap, not one 3,000 px square (ruling O234).
 */
export const POOL_DRAW_PX = 128;

/**
 * Native: the transform that puts a pool drawn `POOL_DRAW_PX` square, laid out at the screen origin and
 * scaled about its own centre, where the full-size pool stood: centre at `(x, y)` plus the drift at
 * `progress`, `radius * 2` across times the drift scale.
 */
export const poolTransform = (
  progress: number,
  drift: { toX: number; toY: number; scale: number },
  x: number,
  y: number,
  radius: number,
  vmax: number,
) => {
  'worklet';
  const half = POOL_DRAW_PX / 2;
  return {
    translateX: x - half + progress * drift.toX * vmax,
    translateY: y - half + progress * drift.toY * vmax,
    scale: ((radius * 2) / POOL_DRAW_PX) * (1 + progress * (drift.scale - 1)),
  };
};

/** The vignette band across the top is 260 px tall, 320 px from 1024 px wide. */
export const vignetteHeightPx = (w: number): number => (w >= 1024 ? 320 : 260);

/** The grain tile edge in px. */
export const GRAIN_TILE_PX = 160;

/**
 * Native: how many grain tiles a side needs to cover a `w` × `h` window in either orientation. iOS draws an
 * `Image` with `resizeMode="repeat"` once, not tiled, so the native sky lays the tiles out itself.
 */
export const grainTilesPerSide = (w: number, h: number): number =>
  Math.ceil(Math.max(w, h) / GRAIN_TILE_PX);
