/** Where a value sits along the rail, 0 at `min` to 1 at `max` (shared 9.35). */
export const gdSliderSpot = (value: number, min: number, max: number): number =>
  max <= min ? 0 : Math.min(1, Math.max(0, (value - min) / (max - min)));

/** The value a key moves to (Arrow keys by `arrow`, Page keys by `page`, Home and End), or null for another key. */
export const gdSliderKey = (
  key: string,
  value: number,
  min: number,
  max: number,
  steps: { arrow: number; page: number },
): number | null => {
  const by: Record<string, number> = {
    ArrowRight: steps.arrow,
    ArrowUp: steps.arrow,
    ArrowLeft: -steps.arrow,
    ArrowDown: -steps.arrow,
    PageUp: steps.page,
    PageDown: -steps.page,
  };
  if (key === 'Home') return min;
  if (key === 'End') return max;
  const step = by[key];
  return step === undefined ? null : Math.min(max, Math.max(min, value + step));
};
