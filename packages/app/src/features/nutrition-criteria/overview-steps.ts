/**
 * The five steps of the targets guide ("The path in five steps"). The Tools guides panel reads the same words
 * (docs/revamp/design/tools/design.md 5.12), so the panel and `/tools/targets` cannot drift apart. `key` names a
 * step for a deep link (Tools 8.3).
 */
export const OVERVIEW_STEPS = [
  {
    key: 'vitals',
    title: 'Client vitals',
    detail: 'Sex, age, height, weight, activity, and optional body-fat %.',
  },
  {
    key: 'bmr',
    title: 'BMR (resting burn)',
    detail:
      'Calories the body uses at rest. Mifflin–St Jeor, or Katch–McArdle if body fat is known.',
  },
  {
    key: 'tdee',
    title: 'TDEE (daily burn)',
    detail: 'BMR multiplied by how active the client is each week.',
  },
  {
    key: 'goal',
    title: 'Goal calories',
    detail:
      'TDEE nudged by goal + named pace (clamped), or a coach calorie override (warns, hard min 800).',
  },
  {
    key: 'macros',
    title: 'Macros & fiber',
    detail: 'Protein and fat from body weight; carbs fill the rest; fiber from the calorie target.',
  },
] as const;
