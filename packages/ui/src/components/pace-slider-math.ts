export type PaceSliderWarning = 'none' | 'custom' | 'beyond' | 'floor';

/** The drag bubble's fill, and a label readable on that fill in both modes. */
export const paceBubbleTokens = (warning: PaceSliderWarning): { fill: string; label: string } => {
  if (warning === 'floor') return { fill: 'alertText', label: 'dangerFg' };
  if (warning === 'beyond') return { fill: 'milestoneFill', label: 'accentAquaOnFill' };
  return { fill: 'accentText', label: 'accentFg' };
};

export const SNAP_RATIO = 0.018;

export const clampKcal = (value: number, min: number, max: number): number => {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return Math.min(hi, Math.max(lo, Math.round(value)));
};

/** Lock to a named tick when the pointer is within `ratio` of the track span. */
export const snapToTick = (
  raw: number,
  ticks: readonly { value: number }[],
  min: number,
  max: number,
  ratio = SNAP_RATIO,
): number => {
  const rounded = clampKcal(raw, min, max);
  const span = Math.abs(max - min);
  if (span <= 0 || ticks.length === 0) return rounded;
  const threshold = span * ratio;
  let best: number | null = null;
  let bestDist = Infinity;
  for (const tick of ticks) {
    const dist = Math.abs(rounded - tick.value);
    if (dist < threshold && dist < bestDist) {
      best = tick.value;
      bestDist = dist;
    }
  }
  return best ?? rounded;
};

export const statusPillLabel = (
  warning: PaceSliderWarning,
  tickLabel: string,
  onSuggested: boolean,
): string => {
  if (warning === 'floor') return 'Below calorie floor';
  if (warning === 'beyond') {
    return tickLabel === '' ? 'Beyond recommended' : `${tickLabel} · Beyond recommended`;
  }
  if (warning === 'custom') return 'Custom pace';
  if (onSuggested) return tickLabel === '' ? 'Suggested' : `${tickLabel} · Suggested`;
  return tickLabel;
};

export const statusPillTone = (
  warning: PaceSliderWarning,
): 'alert' | 'milestone' | 'neutral' | 'accent' => {
  if (warning === 'floor') return 'alert';
  if (warning === 'beyond') return 'milestone';
  if (warning === 'custom') return 'neutral';
  return 'accent';
};

/** Map kcal onto 0..1 along the track. `invert` puts higher kcal on the left (deficit). */
export const kcalToT = (kcal: number, min: number, max: number, invert: boolean): number => {
  if (max === min) return 0.5;
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const raw = (clampKcal(kcal, lo, hi) - lo) / (hi - lo);
  const t = invert ? 1 - raw : raw;
  return Math.min(1, Math.max(0, t));
};

export const tToKcal = (t: number, min: number, max: number, invert: boolean): number => {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  const clampedT = Math.min(1, Math.max(0, t));
  const raw = invert ? 1 - clampedT : clampedT;
  return Math.round(lo + raw * (hi - lo));
};

/** Map a pointer's clientX onto 0..1 given the track's viewport box. */
export const tFromClientX = (clientX: number, left: number, width: number): number => {
  if (width <= 0) return 0.5;
  return Math.min(1, Math.max(0, (clientX - left) / width));
};

export type PositionedTick = {
  value: number;
  label: string;
  t: number;
};

/** Place named ticks on the track. Collapsed kcal values become a single mark. */
export const positionedTicks = (
  ticks: readonly { value: number; label: string }[],
  min: number,
  max: number,
  invert: boolean,
): PositionedTick[] => {
  const uniqueValues = new Set(ticks.map((tick) => tick.value));
  if (uniqueValues.size <= 1) {
    const preferred = ticks[Math.floor(ticks.length / 2)] ?? ticks[0];
    if (preferred === undefined) return [];
    return [
      {
        value: preferred.value,
        label: preferred.label,
        t: kcalToT(preferred.value, min, max, invert),
      },
    ];
  }
  return ticks.map((tick) => ({
    value: tick.value,
    label: tick.label,
    t: kcalToT(tick.value, min, max, invert),
  }));
};

export const nearestTickLabel = (
  kcal: number,
  ticks: readonly { value: number; label: string }[],
): string => {
  const first = ticks[0];
  if (first === undefined) return '';
  let best = first;
  for (const tick of ticks) {
    if (Math.abs(tick.value - kcal) < Math.abs(best.value - kcal)) best = tick;
  }
  return best.label;
};

export const stepKcal = (
  kcal: number,
  min: number,
  max: number,
  invert: boolean,
  direction: -1 | 1,
  amount: number,
): number => {
  const delta = invert ? -direction * amount : direction * amount;
  return clampKcal(kcal + delta, min, max);
};
