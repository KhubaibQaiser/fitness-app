import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardShadow } from './card-shadow';

// On an iPhone the alpha in `shadowColor` is ignored: `rgba(22,26,32,0.06)` at `shadowOpacity: 1` drew the
// card's edge near `#8c8f94` instead of the mock's 6% (F5e round 9, seen on a device).
describe('cardShadow', () => {
  it('gives iOS an opaque colour with the 6% in shadowOpacity', () => {
    expect(cardShadow('ios')).toEqual({
      shadowColor: 'rgb(22,26,32)',
      shadowOffset: { width: 0, height: 1 },
      shadowRadius: 2,
      shadowOpacity: 0.06,
    });
  });

  it('leaves web on the alpha colour, which renders 0 1px 2px rgba(22,26,32,0.06)', () => {
    expect(cardShadow('web')).toEqual({
      shadowColor: 'rgba(22,26,32,0.06)',
      shadowOffset: { width: 0, height: 1 },
      shadowRadius: 2,
      shadowOpacity: 1,
    });
  });

  it('leaves Android on elevation', () => {
    expect(cardShadow('android')).toEqual({ elevation: 1 });
  });

  it('is the shadow Card spreads, by platform', () => {
    const card = readFileSync(new URL('./card.tsx', import.meta.url), 'utf8');
    expect(card).toContain('...cardShadow(Platform.OS),');
    // Only the `elevated` variant may still set a shadow colour in the file itself.
    expect(card.match(/shadowColor/g)).toHaveLength(1);
  });
});
