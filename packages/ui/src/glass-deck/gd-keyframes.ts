/**
 * Keyframe timing (10.10). CSS `@keyframes` put the curve on each segment between keyframes; Web
 * Animations (`anim()`) put it once on the whole animation, straight lines between the keyframes.
 */

export const stop = (list: readonly number[], i: number): number => {
  const v = list[i];
  if (v === undefined) throw new Error(`no keyframe stop at ${i}`);
  return v;
};

/** CSS kind: each segment's duration is its share of the whole. Offsets run 0 to 1, e.g. the pop `[0, .35, 1]` over 420 ms gives 147 and 273. */
export const segmentDurations = (totalMs: number, offsets: readonly number[]): number[] => {
  if (offsets.length < 2 || stop(offsets, 0) !== 0 || stop(offsets, offsets.length - 1) !== 1)
    throw new Error('segmentDurations: offsets must start at 0 and end at 1');
  return offsets.slice(1).map((offset, i) => totalMs * (offset - stop(offsets, i)));
};

/**
 * Whole-curve kind: `progress` is the curve's output (0 to 1); this maps it through the keyframes with
 * straight lines between them. Past the ends it extends the last line, as an overshooting curve does.
 */
export const interpolateStops = (
  progress: number,
  offsets: readonly number[],
  values: readonly number[],
): number => {
  'worklet';
  if (offsets.length !== values.length || offsets.length < 2)
    throw new Error('interpolateStops: one value per offset, at least two');
  let i = 1;
  while (i < offsets.length - 1 && progress > stop(offsets, i)) i += 1;
  const o0 = stop(offsets, i - 1);
  const o1 = stop(offsets, i);
  const v0 = stop(values, i - 1);
  return v0 + ((progress - o0) / (o1 - o0)) * (stop(values, i) - v0);
};
