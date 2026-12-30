import { describe, expect, it } from 'vitest';
import type { Restriction } from '@gymos/contracts';
import { qk } from './query-keys';

describe('dietary preview query key', () => {
  const egg: Restriction[] = [{ type: 'ALLERGY_SEVERE', code: 'allergen:egg' }];

  it("sits under the client's plans, so a write that invalidates them refreshes it", () => {
    expect(qk.dietaryPreview('c1', egg)).toEqual(['plans', 'c1', 'dietary-preview', egg]);
    expect(qk.dietaryPreview('c1', egg).slice(0, 2)).toEqual(qk.plans('c1'));
  });

  it('keeps each client and each set of restrictions apart', () => {
    expect(qk.dietaryPreview('c1', egg)).not.toEqual(qk.dietaryPreview('c2', egg));
    expect(qk.dietaryPreview('c1', egg)).not.toEqual(qk.dietaryPreview('c1', []));
  });
});

describe('food search key', () => {
  it("for a client it sits under the client's plans, so new dietary rules refresh it", () => {
    expect(qk.foods('rice', 'c1').slice(0, 2)).toEqual(qk.plans('c1'));
    expect(qk.foods('rice', 'c1')).not.toEqual(qk.foods('rice', 'c2'));
    expect(qk.foods('rice')).toEqual(['foods', 'rice']);
  });
});
