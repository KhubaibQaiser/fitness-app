import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetCircuit } from './circuit';
import { hasContactDetails } from './contact-details';
import { fallbackNarrative } from './fallback';
import { narrate } from './narrate';
import type { NarrativeInput } from './types';

describe('hasContactDetails', () => {
  it.each([
    '1200 1500 1800 kcal',
    'Use the 1200, 1500 and 1800 kcal plans',
    'Keep days at 1200 - 1500 - 1800 kcal',
    'Stay in the 1200-1500 kcal range',
    'Aim for 1500 - 2000 kcal',
    'Protein 120 - 150 g a day',
    'Portions of 100 150 200 g rice',
    'Rice 100-150-200 g by option',
    'Reps 12 - 10 - 8 - 6',
    'Sets of 12 10 8 6 4',
    'Breakfast 7-9, lunch 12-2, dinner 7-9',
    'Ramadan 2026-02-18 to 2026-03-19',
    'From 18-02-2026',
    'From 18 02 2026 on, sehri before 5',
    'Ready by 23/12/2026',
    'Prefer desi names.\n1200\n1500\n1800',
    'Use 2 roti, 150 g chicken and 1 cup daal',
    'Water 2000 3000 ml',
    '10 000 - 12 000 steps',
    'Use 1/2 cup rice and/or roti',
    'Add 1 1/2 cups, 1.5g/kg',
    'Keep it warm.No jargon',
    'Use daal.in winter add ghee',
    '',
  ])('passes %j', (text) => {
    expect(hasContactDetails(text)).toBe(false);
  });

  it.each([
    'Call 0300 1234567',
    'Call 0300-1234567',
    'Call 03001234567',
    'Call (0300) 1234567',
    'Call +92 300 1234567',
    'Call (042) 3571 2345',
    'Warm names.\nCall 0300 1234567\nShort notes.',
    'Mail ali@example.com',
    'Mail mailto:ali@example.com',
    'See https://example.com/menu',
    'See HTTP://EXAMPLE.COM',
    'See www.example.com',
    'See example.com/menu',
  ])('finds the contact details in %j', (text) => {
    expect(hasContactDetails(text)).toBe(true);
  });

  it('reads the longest text a coach can save quickly', () => {
    const started = performance.now();
    for (const part of ['0300 ', '1-', '(', 'a.', 'a@', '+92 ', 'www.', '/'])
      hasContactDetails(part.repeat(2000).slice(0, 2000));
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('narrate with contact details in the instructions', () => {
  beforeEach(() => resetCircuit());
  afterEach(() => vi.restoreAllMocks());

  it('gives the standard names and reads neither the cache nor the model', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const get = vi.fn();
    const input: NarrativeInput = {
      locale: 'en',
      cuisineContext: 'pakistani',
      verbosity: 'standard',
      days: [{ day: 1, meals: [{ slot: 'snack', items: [{ foodName: 'Banana', grams: 118 }] }] }],
    };
    const result = await narrate(
      input,
      {
        mode: 'local',
        baseUrl: 'http://llm.local',
        model: 'test-model',
        verbosity: 'standard',
        coachAddendum: 'Warm names. Call 0300 1234567',
      },
      { cache: { get, set: vi.fn() } },
    );
    expect(result.fellBack).toBe(true);
    expect(result.output).toEqual(fallbackNarrative(input));
    expect(get).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
