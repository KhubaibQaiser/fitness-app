export const GRAMS_STEP = 10;

export type GramsStep = {
  grams: number;
  /** The haptic the press earns: a step tick, or the bound tick when it meets or stays at a bound. */
  haptic: 'step' | 'bound';
};

/** The typed text as whole grams; empty or unreadable text counts as 0. */
export const gramsFromText = (text: string): number => {
  const grams = Number.parseInt(text.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(grams) ? grams : 0;
};

/** ±10 g from whatever was typed (137 steps to 127 or 147), kept inside the bounds (O66). */
export const stepGrams = (grams: number, direction: 1 | -1, min = 0, max = 9999): GramsStep => {
  const next = Math.min(max, Math.max(min, grams + direction * GRAMS_STEP));
  return { grams: next, haptic: next === min || next === max ? 'bound' : 'step' };
};
