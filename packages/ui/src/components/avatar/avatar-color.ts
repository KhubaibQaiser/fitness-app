import { primitiveColors as p } from '../../tokens/floodlight.generated';

/**
 * O66: six hues, never the brand, status or neutral: the fill at step 100 and initials at step 800 in light,
 * reversed in dark (initials at 6.23:1 to 6.90:1).
 */
export const AVATAR_HUES = [
  [p.ultra100, p.ultra800],
  [p.iris100, p.iris800],
  [p.orchid100, p.orchid800],
  [p.sky100, p.sky800],
  [p.aqua100, p.aqua800],
  [p.apricot100, p.apricot800],
] as const;

/** 32-bit FNV-1a of a string's UTF-16 code units. */
export const fnv1a = (text: string) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
};

/** The client's hue slot: FNV-1a of the client id, modulo 6. */
export const avatarSlot = (clientId: string) => fnv1a(clientId) % AVATAR_HUES.length;

/** The fill and initials colours for a slot in this mode. */
export const avatarColors = (slot: number, dark: boolean) => {
  const hue = AVATAR_HUES[slot];
  if (!hue) throw new Error(`avatar: slot ${slot} is outside 0–${AVATAR_HUES.length - 1}`);
  const [step100, step800] = hue;
  return dark ? { bg: step800, fg: step100 } : { bg: step100, fg: step800 };
};

/**
 * The first character of the first and last words: "Demo client 14" is "D1", "Aisha" is "A". A word's leading
 * characters that are neither a letter nor a digit, in any script, don't count: "Adnan (Demo)" is "AD".
 */
export const avatarInitials = (name: string) => {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean);
  const first = words[0];
  if (!first) return '?';
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  return [first, last]
    .filter((word): word is string => word !== undefined)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
    .join('');
};
