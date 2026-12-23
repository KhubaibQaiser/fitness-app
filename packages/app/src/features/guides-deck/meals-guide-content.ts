import { BREAKFAST_FOOD_NAMES, PREP_PREFERENCES } from '@gymos/core/nutrition';
import type { GuideBlock, GuideInfo, GuideSection } from './guide-types';
import { MEAL_COUNTS, MEALS_DAY_NAME, mealsDay, type MealCount } from './meals-guide-day';

export const MEALS_GUIDE: GuideInfo = {
  title: 'How meals are planned',
  who: 'How a day’s meals are put together.',
  lead: 'Each day is built from fixed meal templates, not AI guesses. You pick 3, 4 or 5 meals when generating a plan. Each meal draws only from foods that fit it, so breakfast stays breakfast.',
  other: {
    href: '/tools/targets',
    title: 'How targets work',
    line: 'BMR, TDEE, goals, macros, fiber and safety.',
  },
};

const SNACKS: Record<MealCount, string> = {
  3: 'With 3 meals there is no snack.',
  4: 'One snack: fruit and fat.',
  5: 'Morning snack: fruit. Afternoon snack: fat.',
};

const text = (words: string): GuideBlock => ({ kind: 'text', text: words });
const quiet = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'quiet' });
const PATTERN: GuideBlock = { kind: 'heading', text: 'Pattern' };

export const mealsGuideSections = (count: MealCount): GuideSection[] => [
  {
    id: 'overview',
    title: 'Meals per day',
    blocks: [
      text('Each bar is a meal’s share of the day’s calories.'),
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
        'Breakfast uses only the foods below. Chicken, beef and other lunch proteins never appear here.',
      ),
      PATTERN,
      quiet('Protein, staple and a drink. The drink is always 1 cup.'),
      { kind: 'heading', text: 'Breakfast foods' },
      { kind: 'tags', tags: BREAKFAST_FOOD_NAMES },
    ],
  },
  {
    id: 'lunch',
    title: 'Lunch',
    blocks: [
      text(
        'Carries most of the day’s carbs and fat, because dinner has no staple and no added fat.',
      ),
      PATTERN,
      quiet('Protein, staple, vegetable and fat. The fat is olive oil when it is available.'),
    ],
  },
  {
    id: 'dinner',
    title: 'Dinner',
    blocks: [
      text('Protein with a salad or vegetable. No staple carbs and no added fat.'),
      PATTERN,
      quiet(
        'Protein and vegetable. For example chicken with kachumber, fish with palak, paneer with salad.',
      ),
    ],
  },
  {
    id: 'snacks',
    title: 'Snacks',
    blocks: [
      text('Only when you add 1 or 2 snacks while generating a plan.'),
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
        text: 'Shown on every meal plan screen, and given to the AI as a hint for prep notes.',
        tone: 'small',
      },
    ],
  },
];
