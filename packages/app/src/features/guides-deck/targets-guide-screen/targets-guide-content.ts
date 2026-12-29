import type { ReactNode } from 'react';
import { LOSE_MACRO_WEIGHT_MAX_BMI, PROTEIN_G_PER_KG } from '@gymos/core/nutrition';
import { OVERVIEW_STEPS } from '../../nutrition-criteria/overview-steps';
import type { GuideBlock, GuideInfo, GuideRow, GuideSection } from '../guide-types';
import type { targetsExampleLines } from './targets-guide-example';

export const TARGETS_GUIDE: GuideInfo = {
  title: 'How targets work',
  pane: 'Example and contents',
  who: 'How GymOS works out calories and macros.',
  lead: 'GymOS sets calorie and macro targets with fixed formulas, not AI guesses. Every new goal follows five steps, in this order.',
  other: {
    href: '/tools/meals',
    title: 'How meals are planned',
    line: 'Meals a day, and what goes in each.',
  },
};

const LOSE_WEIGHT_CAP = `For Lose fat, protein and fat count body weight only up to a BMI of ${LOSE_MACRO_WEIGHT_MAX_BMI}.`;

type StepKey = (typeof OVERVIEW_STEPS)[number]['key'];

const text = (words: string): GuideBlock => ({ kind: 'text', text: words });
const quiet = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'quiet' });
const small = (words: string): GuideBlock => ({ kind: 'text', text: words, tone: 'small' });
const heading = (words: string): GuideBlock => ({ kind: 'heading', text: words });
const formula = (...lines: string[]): GuideBlock => ({ kind: 'formula', lines });
const rows = (...list: GuideRow[]): GuideBlock => ({ kind: 'rows', rows: list });

export const targetsGuideSections = (
  example: ReturnType<typeof targetsExampleLines>,
  paces: ReactNode,
): GuideSection[] => {
  const steps: Record<StepKey, GuideBlock[]> = {
    vitals: [text('Sex, age, height, weight and activity.')],
    bmr: [
      text('Calories the body uses at rest.'),
      heading('Formula: Mifflin–St Jeor'),
      quiet(
        'From weight, height, age and sex. Body fat % is recorded, but doesn’t change the target.',
      ),
      formula(
        'BMR = 10 × weight + 6.25 × height − 5 × age + sex term',
        'Men + 5 · Women − 161',
        'Weight in kg, height in cm',
      ),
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
      quiet('Lowest for Maintain. The other goals need more to keep or build muscle.'),
      rows(
        { label: 'Lose fat', value: `${PROTEIN_G_PER_KG.LOSE} g/kg` },
        { label: 'Recomp', value: `${PROTEIN_G_PER_KG.RECOMP} g/kg` },
        { label: 'Maintain', value: `${PROTEIN_G_PER_KG.MAINTAIN} g/kg` },
        { label: 'Gain', value: `${PROTEIN_G_PER_KG.GAIN} g/kg` },
      ),
      quiet(LOSE_WEIGHT_CAP),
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
          small: 'Last resort. Very low own calories can go below both',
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
        'Fiber is set as a goal target. Plan totals show calories, protein, fat and carbs only.',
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
          { label: 'Largest deficit', value: '25% of TDEE', small: 'Named paces stop here' },
          { label: 'Largest surplus', value: '15% of TDEE', small: 'Named paces stop here' },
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
          'The named paces (Gentle, Standard, Aggressive) are held inside the limits above. A named pace is refused only when protein and fat can’t fit its calories. Dragging Pace past the named paces warns instead, and create and save stay available. Weekly check-in suggestions are still held inside the limits. A goal’s calories stay the same until you change the goal. Applying a check-in changes the plan, not the goal.',
        ),
        heading('Expected weekly weight change'),
        quiet('From the gap between target calories and TDEE, at about 7,700 kcal per kg.'),
        formula('kg a week = (target − TDEE) × 7 ÷ 7,700', 'A minus is a loss, a plus a gain'),
        heading('After the first target'),
        quiet(
          'Weekly check-ins draw a straight line through the last 3 to 6 weeks of weigh-ins and compare it with the expected rate. If a change is needed, carbs move first, then fat towards its floor. For Lose fat, protein can go down last, to no less than 1.6 g per kg of the weight that counts.',
        ),
        small(
          'GymOS provides general fitness nutrition guidance, not medical advice. Use clinical judgment for clients with medical conditions.',
        ),
      ],
    },
  ];
};
