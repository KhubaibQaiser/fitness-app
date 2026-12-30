import { describe, expect, it } from 'vitest';
import {
  AVATAR_HUES,
  avatarColors,
  avatarInitials,
  avatarSlot,
  fnv1a,
} from './avatar/avatar-color';
import { segmentsFit } from './segmented-control/segment-fit';
import { darken, withAlpha } from './state-layer-colours';

describe('avatar (O66)', () => {
  it('hashes with 32-bit FNV-1a', () => {
    // Published FNV-1a test vectors.
    expect(fnv1a('')).toBe(0x811c9dc5);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('keys the slot by the client id, modulo 6, and spreads ids over all six hues', () => {
    expect(AVATAR_HUES).toHaveLength(6);
    expect(avatarSlot('foobar')).toBe(0xbf9cf968 % 6);
    const slots = new Set(Array.from({ length: 60 }, (_, i) => avatarSlot(`client-${i}`)));
    expect(slots.size).toBe(6);
  });

  it('draws the fill at step 100 and initials at step 800 in light, reversed in dark', () => {
    expect(avatarColors(0, false)).toEqual({ bg: '#E5EEFF', fg: '#2F3FC4' });
    expect(avatarColors(5, true)).toEqual({ bg: '#8A3A02', fg: '#FFE9DC' });
    expect(() => avatarColors(6, false)).toThrow(/slot 6/);
  });

  it('takes the first character of the first and last words', () => {
    expect(avatarInitials('Demo client 14')).toBe('D1');
    expect(avatarInitials('aisha khan')).toBe('AK');
    expect(avatarInitials('Aisha')).toBe('A');
    expect(avatarInitials('  ')).toBe('?');
  });

  it("skips a word's leading characters that are neither a letter nor a digit, in any script", () => {
    expect(avatarInitials('Adnan (Demo)')).toBe('AD');
    expect(avatarInitials('"Aisha"')).toBe('A');
    // A word with no letter or digit isn't a word; a name with none falls back as an empty one does.
    expect(avatarInitials('Aisha - Khan')).toBe('AK');
    expect(avatarInitials('Aisha (!)')).toBe('A');
    expect(avatarInitials('(--) ...')).toBe('?');
    // Urdu, and a digit in another script.
    expect(avatarInitials('«عدنان» (خان)')).toBe('عخ');
    expect(avatarInitials('Demo client ١٤')).toBe('D١');
  });
});

describe('segmented control fit (O66: by measuring, not a fixed width)', () => {
  const five = [28, 34, 52, 30, 40];

  it('shows segments until the labels are measured', () => {
    expect(segmentsFit([], 300)).toBe(true);
    expect(segmentsFit(five, undefined)).toBe(true);
  });

  it('turns to a list at 390 and stays segments at 834', () => {
    expect(segmentsFit([60, 64, 88, 70, 76], 358)).toBe(false);
    expect(segmentsFit([60, 64, 88, 70, 76], 802)).toBe(true);
  });
});

describe('state layer (O66)', () => {
  it('lays fg.primary at an alpha, written to fit a flat clause', () => {
    expect(withAlpha('#171B28', 0.08)).toBe('rgba(23,27,40,0.08)');
    expect(withAlpha('#F3F6FA', 0.14)).toBe('rgba(243,246,250,0.14)');
  });

  it('darkens the danger fill by 12% and 24%', () => {
    expect(darken('#C51C2E', 0.12)).toBe('#ad1928');
    expect(darken('#C51C2E', 0.24)).toBe('#961523');
  });

  it('fails on a colour it cannot read, rather than drawing nothing', () => {
    expect(() => withAlpha('var(--fgPrimary)', 0.08)).toThrow(/#RRGGBB/);
  });
});
