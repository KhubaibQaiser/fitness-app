import { describe, expect, it, vi } from 'vitest';
import type { Food, Restriction } from '@gymos/contracts';
import { blockedAllergens } from './plan-deck-view';

vi.mock('../../api', () => ({ useFoods: vi.fn() }));
const { foodHits } = await import('./use-plan-deck-food-search');

const food = (name: string, allergenTags: string[] = []) =>
  ({ id: name, name, allergenTags, per100g: { kcal: 1130 }, servingUnits: [] }) as unknown as Food;

describe('the food results (17.7)', () => {
  it('shows six matches with the catalog energy, only those that match what is typed now', () => {
    const foods = [food('dal'), ...Array.from({ length: 8 }, (_, i) => food(`rice ${i}`))];
    const hits = foodHits(foods, 'RICE', {});
    expect(hits).toHaveLength(6);
    expect(hits[0]).toMatchObject({
      name: 'Rice 0',
      energy: '1,130 kcal per 100 g',
      blocked: null,
    });
  });
  it('blocks every allergen the server refuses and names its real kind', () => {
    const blocked = blockedAllergens(['peanut', 'milk', 'egg'], [
      { type: 'ALLERGY_SEVERE', code: 'allergen:peanut' },
      { type: 'INTOLERANCE', code: 'allergen:milk' },
    ] as Restriction[]);
    const said = (tag: string) => foodHits([food('bar', [tag])], 'bar', blocked)[0]?.blocked;
    expect(said('peanut')).toBe('Contains peanut, a severe allergy for this client');
    expect(said('milk')).toBe('Contains milk, an intolerance for this client');
    expect(said('egg')).toBe('Contains egg, restricted for this client');
    expect(said('soy')).toBeNull();
  });
});
