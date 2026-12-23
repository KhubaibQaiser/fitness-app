import { BREAKFAST_FOOD_NAMES, PREP_PREFERENCES } from '@gymos/core/nutrition';
import type { GuideBlock, GuideInfo, GuideSection } from './guide-types';
import { MEAL_COUNTS, MEALS_DAY_NAME, mealsDay, type MealCount } from './meals-guide-day';

export const MEALS_GUIDE: GuideInfo = {
  title: 'How meals are planned',
  pane: 'Meals a day and contents',
  who: 'How a day’s meals are put together.',
  lead: 'Each day is built from fixed meal templates, not AI guesses. A new plan starts with three meals and one snack. Add or remove snacks in the draft. Each meal draws from foods that suit it.',
  other: {
    href: '/tools/targets',
    title: 'How targets work',
    line: 'BMR, TDEE, goals, macros, fiber and safety.',
  },
};

const SNACKS: Record<MealCount, string> = {
  3: 'With 3 meals there is no snack.',
  4: 'One snack: fruit, bread or a snack food, sometimes with yogurt, an egg or nuts.',
  5: 'Two snacks, each built the same way.',
};

const text = (words: string): GuideBlock => ({ kind: 'text', text: words });
const quiet = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'quiet' });
const PATTERN: GuideBlock = { kind: 'heading', text: 'Pattern' };

export const mealsGuideSections = (count: MealCount): GuideSection[] => [
  {
    id: 'overview',
    title: 'Meals per day',
    blocks: [
      text('Each meal’s share of the day’s calories.'),
      {
        kind: 'rows',
        rows: MEAL_COUNTS.map((n) => ({
          label: MEALS_DAY_NAME[n],
          small: mealsDay(n)
            .map((m) => `${m.name} ${m.share}%`)
            .join(' · '),
        })),
      },
    ],
  },
  {
    id: 'breakfast',
    title: 'Breakfast',
    blocks: [
      text(
        'Breakfast starts from the foods below. It can borrow a protein or a staple from lunch and dinner.',
      ),
      PATTERN,
      quiet(
        'Protein, staple and a drink, sometimes with fruit, yogurt or a fat. The drink is always 1 cup.',
      ),
      { kind: 'heading', text: 'Breakfast foods' },
      { kind: 'tags', tags: BREAKFAST_FOOD_NAMES },
    ],
  },
  {
    id: 'lunch',
    title: 'Lunch',
    blocks: [
      text('The biggest meal of the day.'),
      PATTERN,
      quiet(
        'Protein, staple and a vegetable or fruit, sometimes with a fat. Olive oil is preferred.',
      ),
    ],
  },
  {
    id: 'dinner',
    title: 'Dinner',
    blocks: [
      text('Built like lunch, from the same kind of foods.'),
      PATTERN,
      quiet('Protein, staple and a vegetable or fruit, sometimes with a fat.'),
    ],
  },
  {
    id: 'snacks',
    title: 'Snacks',
    blocks: [
      text('A new plan starts with three meals and one snack. Add or remove snacks in the draft.'),
      {
        kind: 'example',
        title: MEALS_DAY_NAME[count],
        line: { before: SNACKS[count], result: '', after: '' },
      },
    ],
  },
  {
    id: 'prep',
    title: 'Prep',
    blocks: [
      text(PREP_PREFERENCES.summary),
      {
        kind: 'text',
        text: 'Given to the AI as a hint for prep notes.',
        tone: 'small',
      },
    ],
  },
];
