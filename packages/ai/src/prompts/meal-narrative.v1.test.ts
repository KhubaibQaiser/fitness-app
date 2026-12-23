import { describe, expect, it } from 'vitest';
import { PREP_PREFERENCES } from '@gymos/core/nutrition';
import { MEAL_NARRATIVE_SYSTEM } from './meal-narrative.v1';

describe('MEAL_NARRATIVE_SYSTEM', () => {
  it('gives the prep preferences as a hint for prep notes, as the meals guide says', () => {
    expect(MEAL_NARRATIVE_SYSTEM).toContain(
      `When prep notes mention a sweetener, prefer ${PREP_PREFERENCES.sweetener}.`,
    );
    expect(MEAL_NARRATIVE_SYSTEM).toContain(
      `When oil is needed for light frying, prefer ${PREP_PREFERENCES.cookingOil}.`,
    );
  });
});
