import type { ReactNode } from 'react';
import { OVERVIEW_STEPS } from '../nutrition-criteria/overview-steps';
import type { GuideBlock, GuideInfo, GuideRow, GuideSection } from './guide-types';
import type { targetsExampleLines } from './targets-guide-example';

export const TARGETS_GUIDE: GuideInfo = {
  title: 'How targets work',
  who: 'How GymOS works out calories and macros.',
  lead: 'GymOS sets calorie and macro targets with fixed formulas, not AI guesses. Every new goal follows five steps, in this order.',
  other: {
    href: '/tools/meals',
    title: 'How meals are planned',
    line: 'Meals a day, and what goes in each.',
  },
};

type StepKey = (typeof OVERVIEW_STEPS)[number]['key'];

const text = (words: string): GuideBlock => ({ kind: 'text', text: words });
const quiet = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'quiet' });
const small = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'small' });
const heading = (words: string): GuideBlock => ({ kind: 'heading', text: words });
const formula = (...lines: string[]): GuideBlock => ({ kind: 'formula', lines });
const rows = (...list: GuideRow[]): GuideBlock => ({ kind: 'rows', rows: list });

const HELD = 'Named paces stop here; your own calories warn';

export const targetsGuideSections = (
  example: ReturnType<typeof targetsExampleLines>,
  paces: ReactNode,
): GuideSection[] => {
  const steps: Record<StepKey, GuideBlock[]> = {
    vitals: [text('Sex, age, height, weight, activity, and body fat % when one is on file.')],
    bmr: [
      text('Calories the body uses at rest.'),
      heading('Default formula: Mifflin–St Jeor'),
      quiet('From weight, height, age and sex. Used when body fat % is not on file.'),
      formula(
        'BMR = 10 × weight + 6.25 × height − 5 × age + sex term',
        'Men + 5 · Women − 161',
        'Weight in kg, height in cm',
      ),
      heading('When body fat is known: Katch–McArdle'),
      quiet('Uses lean mass instead of the Mifflin equation.'),
      formula('Lean mass = weight × (1 − body fat % ÷ 100)', 'BMR = 370 + 21.6 × lean mass'),
    ],
    tdee: [
      text('BMR multiplied by how active the client is each week.'),
      formula('TDEE = BMR × activity'),
      rows(
        { label: 'Sedentary', value: '× 1.2' },
        { label: 'Light', value: '× 1.375' },
        { label: 'Moderate', value: '× 1.55' },
        { label: 'Very active', value: '× 1.725' },
        { label: 'Athlete', value: '× 1.9' },
      ),
    ],
    goal: [
      text('TDEE is nudged by the goal you pick and how fast you want to move.'),
      { kind: 'slot', node: paces },
    ],
    macros: [
      text(
        'Protein and fat first. Carbs fill the leftover calories. Fiber is a separate gram target.',
      ),
      heading('Protein by goal'),
      quiet('Higher in a deficit to help preserve lean mass.'),
      rows(
        { label: 'Lose fat', value: '2.2 g/kg' },
        { label: 'Recomp', value: '2 g/kg' },
        { label: 'Maintain', value: '1.6 g/kg' },
        { label: 'Gain', value: '1.8 g/kg' },
      ),
      heading('Fat and carbs'),
      rows(
        { label: 'Fat (default)', value: '0.9 g/kg' },
        {
          label: 'Fat (minimum)',
          value: '0.8 g/kg',
          small: 'If calories are too low for the default',
        },
        {
          label: 'Protein floor',
          value: '1.6 g/kg',
          small: 'Last resort before the split is refused',
        },
        {
          label: 'Carbs',
          value: 'What’s left',
          small: 'After protein and fat take their calorie share',
        },
      ),
      heading('Calories per gram (Atwater)'),
      rows(
        { label: 'Protein', value: '4 kcal/g' },
        { label: 'Carbs', value: '4 kcal/g' },
        { label: 'Fat', value: '9 kcal/g' },
      ),
      formula('Remaining = target − (protein × 4) − (fat × 9)', 'Carbs (g) = remaining kcal ÷ 4'),
      heading('Fiber'),
      quiet('14 grams per 1,000 kcal of the calorie target (IOM Adequate Intake).'),
      formula('Fiber (g) = 14 × target kcal ÷ 1,000, rounded'),
      small(
        'Fiber is set as a goal target. Plan totals show calories, protein, fat and carbs only. Food fiber is stored but not added up in tracking yet.',
      ),
    ],
  };
  return [
    ...OVERVIEW_STEPS.map(({ key, title }, i): GuideSection => ({
      id: key,
      title,
      step: i + 1,
      blocks: [...steps[key], { kind: 'example', line: example[key] }],
    })),
    {
      id: 'safety',
      title: 'Safety & progress',
      blocks: [
        text(
          'Named paces stay inside the safety limits. Your own calories warn instead of blocking.',
        ),
        rows(
          { label: 'Women, floor', value: '1,200 kcal a day', small: 'A warning below it' },
          { label: 'Men, floor', value: '1,500 kcal a day', small: 'A warning below it' },
          { label: 'Largest deficit', value: '25% of TDEE', small: HELD },
          { label: 'Largest surplus', value: '15% of TDEE', small: HELD },
          {
            label: 'Weekly change',
            value: '1% of body weight',
            small: 'Named paces stop here',
          },
          {
            label: 'Your own calories, lowest',
            value: '800 kcal a day',
            small: 'Nothing lower can be saved',
          },
        ),
        heading('If a target is unsafe'),
        quiet(
          'The named paces (Gentle, Standard, Aggressive) are held inside the limits above. Only a macro split that cannot fit is refused. Dragging Pace past the named paces warns instead, and create and save stay available. The only hard limit on your own calories is 800 kcal. Weekly check-in suggestions are still held inside the limits. Your own stored calories stay the target until you change them.',
        ),
        heading('Expected weekly weight change'),
        quiet('From the gap between target calories and TDEE, at about 7,700 kcal per kg.'),
        formula('kg a week = (target − TDEE) × 7 ÷ 7,700', 'A minus is a loss, a plus a gain'),
        heading('After the first target'),
        quiet(
          'Weekly check-ins compare the smoothed weight trend with the expected rate. If a change is needed, protein stays fixed. Carbs move first, then fat towards its floor.',
        ),
        small(
          'GymOS provides general fitness nutrition guidance, not medical advice. Use clinical judgment for clients with medical conditions.',
        ),
      ],
    },
  ];
};
