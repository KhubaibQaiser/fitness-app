/**
 * The engine's 1–5 adherence rating in words. Never a percentage or "/10" (bug 3, A8).
 * Anything but a whole 1 to 5 throws.
 */
export const ADHERENCE_WORDS = {
  1: 'Off plan',
  2: 'A few days',
  3: 'About half',
  4: 'Most days',
  5: 'Every day',
} as const;

export type AdherenceRating = keyof typeof ADHERENCE_WORDS;

export const isAdherenceRating = (value: unknown): value is AdherenceRating =>
  typeof value === 'number' && Object.hasOwn(ADHERENCE_WORDS, value);

export const formatAdherence = (rating: number): string => {
  if (!isAdherenceRating(rating)) throw new Error(`Adherence rating must be 1 to 5, got ${rating}`);
  return ADHERENCE_WORDS[rating];
};
