import { describe, expect, it } from 'vitest';
import { BREAKFAST_FOOD_NAMES, MEAL_TEMPLATES, PREP_PREFERENCES } from '@gymos/core/nutrition';
import { MEALS_GUIDE, mealsGuideSections } from './meals-guide-content';
import { MEAL_COUNTS, mealsDay } from './meals-guide-day';

const sections = mealsGuideSections(3);
const blocks = (id: string) => {
  const hit = sections.find((s) => s.id === id);
  if (hit === undefined) throw new Error(`no section ${id}`);
  return hit.blocks;
};

describe('How meals are planned', () => {
  it('keeps its anchors, with no numbered steps', () => {
    expect(MEALS_GUIDE.title).toBe('How meals are planned');
    expect(sections.map((s) => s.id)).toEqual([
      'overview',
      'breakfast',
      'lunch',
      'dinner',
      'snacks',
      'prep',
    ]);
    expect(sections.every((s) => s.step === undefined)).toBe(true);
  });

  it.each(MEAL_COUNTS)('draws a day of %i meals from the engine’s template', (count) => {
    const day = mealsDay(count);
    expect(day.map((m) => m.name.toLowerCase())).toEqual(MEAL_TEMPLATES[count].map((m) => m.slot));
    expect(day.map((m) => m.share / 100)).toEqual(MEAL_TEMPLATES[count].map((m) => m.share));
  });

  it('keeps each meal’s identity when the count changes, so its bar segment eases', () => {
    const ids = MEAL_COUNTS.map((count) => mealsDay(count).map((m) => m.id));
    expect(ids).toEqual([
      ['breakfast', 'lunch', 'dinner'],
      ['breakfast', 'lunch', 'snack', 'dinner'],
      ['breakfast', 'snack-first', 'lunch', 'snack', 'dinner'],
    ]);
  });

  it('lists the shares of each day', () => {
    const rows = blocks('overview').flatMap((b) => (b.kind === 'rows' ? b.rows : []));
    expect(rows).toEqual([
      { label: '3 meals (default)', small: 'Breakfast 28% · Lunch 47% · Dinner 25%' },
      { label: '4 meals, one snack', small: 'Breakfast 25% · Lunch 35% · Snack 12% · Dinner 28%' },
      {
        label: '5 meals, two snacks',
        small: 'Breakfast 24% · Snack 8% · Lunch 32% · Snack 8% · Dinner 28%',
      },
    ]);
  });

  it('says how many snacks a day has as the template does', () => {
    const line = (count: (typeof MEAL_COUNTS)[number]) =>
      mealsGuideSections(count)
        .flatMap((s) => (s.id === 'snacks' ? s.blocks : []))
        .flatMap((b) => (b.kind === 'example' ? [`${b.title ?? ''}: ${b.line.before}`] : []))[0];
    const snacks = MEAL_COUNTS.map((c) => mealsDay(c).filter((m) => m.name === 'Snack').length);
    expect(snacks).toEqual([0, 1, 2]);
    expect(line(3)).toBe('3 meals (default): With 3 meals there is no snack.');
    expect(line(4)).toMatch(/^4 meals, one snack: One snack:/);
    expect(line(5)).toMatch(/^5 meals, two snacks: Morning snack: .* Afternoon snack:/);
  });

  it('shows the engine’s breakfast foods and prep line', () => {
    expect(blocks('breakfast')).toContainEqual({ kind: 'tags', tags: BREAKFAST_FOOD_NAMES });
    expect(blocks('prep')).toContainEqual({ kind: 'text', text: PREP_PREFERENCES.summary });
  });
});
