export const ACTIVITY_LEVELS = [
  { value: '1.2', label: 'Sedentary' },
  { value: '1.375', label: 'Light' },
  { value: '1.55', label: 'Moderate' },
  { value: '1.725', label: 'Very' },
  { value: '1.9', label: 'Athlete' },
] as const;

export type ActivityLevelValue = (typeof ACTIVITY_LEVELS)[number]['value'];

const ACTIVITY_FACTORS = {
  '1.2': 1.2,
  '1.375': 1.375,
  '1.55': 1.55,
  '1.725': 1.725,
  '1.9': 1.9,
} as const satisfies Record<ActivityLevelValue, number>;

export const ACTIVITY_OPTIONS = ACTIVITY_LEVELS.map((row) => ({
  value: ACTIVITY_FACTORS[row.value],
  label: row.label,
}));

export const ACTIVITY_DESCRIPTIONS: Record<ActivityLevelValue, string> = {
  '1.2': 'Desk work and little exercise.',
  '1.375': 'Light exercise 1 to 3 days a week.',
  '1.55': 'Exercise 3 to 5 days a week.',
  '1.725': 'Hard exercise 6 to 7 days a week.',
  '1.9': 'Training twice a day, or a physical job.',
};

export const activityNumber = (level: ActivityLevelValue | null) =>
  ACTIVITY_OPTIONS.find((option) => String(option.value) === level)?.value ?? null;
