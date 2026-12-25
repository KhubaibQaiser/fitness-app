import { gdSliderSpot } from './gd-slider-maths';

/** The knob's size and the rail's inset from each end: the knob's centre runs along the rail (shared 9.35). */
export const GD_SLIDER_KNOB = 28;

/**
 * The whole value under a touch at `x` across a slider `width` wide, as a range input with a 28 px thumb reads it:
 * the rail runs from 14 to `width − 14`, and a touch past either end takes that end.
 */
export const gdSliderValueAt = (x: number, width: number, min: number, max: number): number => {
  const run = width - GD_SLIDER_KNOB;
  if (run <= 0 || max <= min) return min;
  const at = Math.min(1, Math.max(0, (x - GD_SLIDER_KNOB / 2) / run));
  return Math.round(min + at * (max - min));
};

/** The value one accessibility increment or decrement moves to: the screen's arrow step, else 1, kept in range. */
export const gdSliderStep = (value: number, min: number, max: number, by: number): number =>
  Math.min(max, Math.max(min, value + by));

/** The filled part's start and width along the rail, as 0 to 1 shares of it. */
export const gdSliderFill = (value: number, fillFrom: number, min: number, max: number) => {
  const v = gdSliderSpot(value, min, max);
  const from = gdSliderSpot(fillFrom, min, max);
  return { start: Math.min(v, from), size: Math.abs(v - from) };
};
