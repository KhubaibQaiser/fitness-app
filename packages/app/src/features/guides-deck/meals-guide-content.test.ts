import { describe, expect, it } from 'vitest';
import openapi from '@gymos/contracts/openapi.json';
import {
  BREAKFAST_FOOD_NAMES,
  MEAL_TEMPLATES,
  PREP_PREFERENCES,
  solveMeal,
  type CandidateFood,
  type MealSlot,
} from '@gymos/core/nutrition';
import { MEALS_GUIDE, mealsGuideSections } from './meals-guide-content';
import { MEAL_COUNTS, MEALS_DAY_NEW_PLAN, mealsDay } from './meals-guide-day';

const sections = mealsGuideSections(3);
const blocks = (id: string) => {
  const hit = sections.find((s) => s.id === id);
  if (hit === undefined) throw new Error(`no section ${id}`);
  return hit.blocks;
};

const lines = (id: string) => blocks(id).flatMap((b) => (b.kind === 'text' ? [b.text] : []));

const templates = MEAL_COUNTS.map((count) => MEAL_TEMPLATES[count]);

const patterns = (slot: MealSlot) => [
  ...new Set(
    templates
      .flat()
      .flatMap((meal) =>
        meal.slot === slot
          ? [
              meal.pattern
                .map(
                  ({ choices, optional }) =>
                    `${optional === true ? 'maybe ' : ''}${choices
                      .map((c) => `${c.group} from ${c.slots.join(' and ')}`)
                      .join(', or ')}`,
                )
                .join('\n'),
            ]
          : [],
      ),
  ),
];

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
      { label: '3 meals', small: 'Breakfast 28% · Lunch 47% · Dinner 25%' },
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
    expect(line(3)).toBe('3 meals: With 3 meals there is no snack.');
    expect(line(4)).toBe(
      '4 meals, one snack: One snack: fruit, bread or a snack food, sometimes with yogurt, an egg or nuts.',
    );
    expect(line(5)).toBe('5 meals, two snacks: Two snacks, each built the same way.');
  });

  it('describes a snack as the engine builds every one', () => {
    expect(patterns('snack')).toEqual([
      [
        'fruit from snack, or snack from snack',
        'maybe dairy from snack and breakfast',
        'maybe protein from breakfast',
        'maybe snack from snack',
        'maybe fat from snack',
        'maybe staple from breakfast',
      ].join('\n'),
    ]);
  });

  it('opens on the day a new plan starts with: three meals and one snack', () => {
    const { mealCount } =
      openapi.paths['/v1/clients/{clientId}/meal-plans/generate'].post.requestBody.content[
        'application/json'
      ].schema.properties;
    expect(MEALS_DAY_NEW_PLAN).toBe(mealCount.default);
    const snacks = mealsDay(MEALS_DAY_NEW_PLAN).filter((m) => m.slot === 'snack').length;
    expect([MEALS_DAY_NEW_PLAN - snacks, snacks]).toEqual([3, 1]);
    const start =
      'A new plan starts with three meals and one snack. Add or remove snacks in the draft.';
    expect(MEALS_GUIDE.lead).toBe(
      `Each day is built from fixed meal templates, not AI guesses. ${start} Each meal draws from foods that suit it.`,
    );
    expect(lines('snacks')).toEqual([start]);
    expect(lines('overview')).toEqual(['Each meal’s share of the day’s calories.']);
  });

  it('prefers olive oil among equal fats, as the engine does', () => {
    const fat = (name: string): CandidateFood => ({
      id: name,
      name,
      foodGroup: 'fat',
      per100g: { kcal: 900, proteinG: 0, fatG: 100, carbsG: 0, fiberG: 0 },
      allergenTags: [],
      servingUnits: [{ name: 'tbsp', grams: 10 }],
      allowedSlots: ['lunch'],
    });
    const picked = Array.from({ length: 200 }, (_, i) => {
      const meal = solveMeal(
        0,
        { kcal: 90, proteinG: 0, fatG: 10, carbsG: 0, fiberG: 0 },
        [fat('Desi ghee'), fat('Olive oil')],
        {
          mealCount: 3,
          seed: `fat ${i}`,
          kcalTolerancePct: 5,
          macroTolerancePct: 10,
          template: [
            {
              slot: 'lunch',
              share: 1,
              pattern: [{ choices: [{ group: 'fat', slots: ['lunch'] }] }],
            },
          ],
        },
      );
      if (!meal.ok) throw new Error(meal.error.code);
      return meal.value.items[0]?.foodName;
    });
    expect(picked.filter((name) => name === 'Olive oil').length).toBeGreaterThan(120);
  });

  it('describes breakfast as the engine builds it, with what it can borrow', () => {
    expect(patterns('breakfast')).toEqual([
      [
        'protein from breakfast, or dairy from breakfast, or protein from lunch and dinner',
        'maybe dairy from breakfast',
        'staple from breakfast, or staple from lunch and dinner',
        'maybe staple from breakfast',
        'maybe fruit from snack',
        'maybe fat from snack',
        'beverage from breakfast',
      ].join('\n'),
    ]);
    expect(lines('breakfast')).toEqual([
      'Breakfast starts from the foods below. It can borrow a protein or a staple from lunch and dinner.',
      'Protein, staple and a drink, sometimes with fruit, yogurt or a fat. The drink is always 1 cup.',
    ]);
  });

  it('gives one cup of the drink, even when two would reach the target', () => {
    const cups = (n: number) =>
      solveMeal(
        0,
        { kcal: 100 * n, proteinG: 5 * n, fatG: 4 * n, carbsG: 11 * n, fiberG: 0 },
        [
          {
            id: 'drink',
            name: 'Drink',
            foodGroup: 'beverage',
            per100g: { kcal: 50, proteinG: 2.5, fatG: 2, carbsG: 5.5, fiberG: 0 },
            allergenTags: [],
            servingUnits: [{ name: 'cup', grams: 200 }],
            allowedSlots: ['breakfast'],
            maxUnits: 4,
          },
        ],
        {
          mealCount: 3,
          seed: 'drink',
          kcalTolerancePct: 5,
          macroTolerancePct: 10,
          template: [
            {
              slot: 'breakfast',
              share: 1,
              pattern: [{ choices: [{ group: 'beverage', slots: ['breakfast'] }] }],
            },
          ],
        },
      );
    expect(cups(1)).toMatchObject({ ok: true, value: { items: [{ portionLabel: '1 cup' }] } });
    expect(cups(2)).toMatchObject({ ok: false, error: { code: 'SOLVER_INFEASIBLE' } });
  });

  it('calls lunch the biggest meal, as it is in every template', () => {
    templates.forEach((day) => {
      const rest = day.filter((m) => m.slot !== 'lunch').map((m) => m.share);
      expect(day.find((m) => m.slot === 'lunch')?.share).toBeGreaterThan(Math.max(...rest));
    });
    expect(lines('lunch')).toEqual([
      'The biggest meal of the day.',
      'Protein, staple and a vegetable or fruit, sometimes with a fat. Olive oil is preferred.',
    ]);
  });

  it('describes dinner as the engine builds it: lunch, with dinner’s own foods', () => {
    const dinner = [
      'protein from dinner, or dairy from dinner',
      'staple from lunch and dinner',
      'maybe staple from lunch and dinner',
      'vegetable from dinner, or fruit from snack',
      'maybe fat from lunch and dinner',
    ].join('\n');
    expect(patterns('dinner')).toEqual([dinner]);
    expect(patterns('lunch')).toEqual([
      dinner.replaceAll(/(protein|dairy|vegetable) from dinner/g, '$1 from lunch'),
    ]);
    expect(lines('dinner')).toEqual([
      'Built like lunch, from the same kind of foods.',
      'Protein, staple and a vegetable or fruit, sometimes with a fat.',
    ]);
  });

  it('shows the engine’s breakfast foods and prep line', () => {
    expect(blocks('breakfast')).toContainEqual({ kind: 'tags', tags: BREAKFAST_FOOD_NAMES });
    expect(lines('prep')).toEqual([
      PREP_PREFERENCES.summary,
      'Given to the AI as a hint for prep notes.',
    ]);
  });
});
