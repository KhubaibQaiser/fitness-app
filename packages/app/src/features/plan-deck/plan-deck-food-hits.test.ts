import { describe, expect, it, vi } from 'vitest';
import type { Food, Restriction } from '@gymos/contracts';
import { blockedAllergens } from './plan-deck-view';

vi.mock('../../api', () => ({ useFoods: vi.fn() }));
const { foodHits } = await import('./use-plan-deck-food-search');

const food = (name: string, allergenTags: string[] = []): Food => ({
  id: name,
  name,
  nameUr: null,
  foodGroup: 'Grains',
  allergenTags,
  per100g: { kcal: 1130, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
  servingUnits: [],
  unit: { name: 'g', grams: 1, step: 10, max: null, maxGrams: null },
});

describe('the food results (17.7)', () => {
  it('shows six matches with the catalog energy, only those that match what is typed now', () => {
    const foods = [food('dal'), ...Array.from({ length: 8 }, (_, i) => food(`rice ${i}`))];
    const hits = foodHits(foods, 'RICE', {});
    expect(hits).toHaveLength(6);
    expect(hits[0]).toMatchObject({
      name: 'Rice 0',
      energy: '1,130 kcal per 100\u00a0g',
      blocked: null,
    });
  });
  it.each([
    ['halal', 'Not marked halal'],
    ['vegetarian', 'Not marked vegetarian'],
    ['vegan', 'Not marked vegan'],
    ['no_beef', 'Has beef'],
    ['no_pork', 'Has pork'],
    ['no_alcohol', 'Has alcohol'],
    [null, null],
    [undefined, null],
  ] as const)(
    'a food that breaks the rule %s stays in the list and says "%s" (O501, O529)',
    (rule, why) => {
      const hits = foodHits(
        [{ ...food('bar'), ...(rule !== undefined && { brokenRule: rule }) }],
        'bar',
        {},
      );
      expect(hits).toHaveLength(1);
      expect(hits[0]?.blocked).toBe(why);
    },
  );
  it('an allergen is named before a rule', () => {
    const both = { ...food('bar', ['milk']), brokenRule: 'vegan' as const };
    expect(foodHits([both], 'bar', { milk: 'milk, restricted for this client' })[0]?.blocked).toBe(
      'Contains milk, restricted for this client',
    );
  });
  it('blocks every allergen the server refuses and names its real kind', () => {
    const restrictions: Restriction[] = [
      { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
      { type: 'INTOLERANCE', code: 'allergen:milk' },
    ];
    const blocked = blockedAllergens(['peanut', 'milk', 'egg'], restrictions);
    const said = (tag: string) => foodHits([food('bar', [tag])], 'bar', blocked)[0]?.blocked;
    expect(said('peanut')).toBe('Contains peanut, a severe allergy for this client');
    expect(said('milk')).toBe('Contains milk, an intolerance for this client');
    expect(said('egg')).toBe('Contains egg, restricted for this client');
    expect(said('soy')).toBeNull();
  });
});
