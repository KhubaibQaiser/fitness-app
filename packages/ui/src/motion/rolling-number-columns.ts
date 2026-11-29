/** One glyph of a rolling number: a 0–9 column that rolls, or a character that just swaps. */
export type RollColumn =
  { key: string; kind: 'digit'; digit: number } | { key: string; kind: 'static'; char: string };

/**
 * Splits the formatted value into columns keyed by place from the right, so the units column stays
 * the same component when 99 becomes 100. A change mid-roll retargets that column from where it is.
 */
export const toRollColumns = (text: string): RollColumn[] => {
  // Formatted numbers are digits, signs and separators, each a single code unit.
  const chars = Array.from(text);
  return chars.map((char, index) => {
    const place = chars.length - 1 - index;
    const digit = char.charCodeAt(0) - 48;
    return digit >= 0 && digit <= 9
      ? { key: `d${place}`, kind: 'digit', digit }
      : { key: `s${place}${char}`, kind: 'static', char };
  });
};

/** The column is a stack of 0–9; showing a digit moves the stack up by that many lines. */
export const rollOffset = (digit: number, lineHeight: number): number => -digit * lineHeight;

export const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Numbers read left to right in RTL layouts too; the row of digit columns is pinned to it. */
export const DIGIT_ROW_DIRECTION = 'ltr' as const;
