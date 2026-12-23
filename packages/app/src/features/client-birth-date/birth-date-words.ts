import { ageOn } from '../../lib/age-on';
import { calendarDateOf } from '../../lib/format/dates';

const long = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const dateAndAge = (dob: string, today: string): string => {
  const date = calendarDateOf(dob);
  const age = ageOn(dob, today);
  if (date === null || age === null) throw new Error('birth date: not a past calendar date');
  return `${long.format(date)}, age ${age}`;
};

export type BirthDateQuestion = {
  asks: 'check' | 'goal';
  title: string;
  line: string;
  keep: string;
  go: string;
};

export const birthDateCheck = (
  dob: string,
  onFile: string | null,
  today: string,
): BirthDateQuestion => ({
  asks: 'check',
  title: `Born ${dateAndAge(dob, today)}`,
  line:
    onFile === null
      ? 'Age sets the calorie target.'
      : `On file now: ${dateAndAge(onFile, today)}. Age sets the calorie target.`,
  keep: 'Cancel',
  go: 'Save',
});

export const GOAL_ON_OLD_AGE: BirthDateQuestion = {
  asks: 'goal',
  title: 'Date of birth saved',
  line: "The goal's calories were worked out with the old age. Open the goal and save it to update them.",
  keep: 'Not now',
  go: 'Open goal',
};
