import { ageYearsFromDob } from '../../lib/goal-preview';

/** The goal form's words that its skeleton draws too, in one place so the two cannot drift (ADR-0028 W4). */
export const GOAL_FORM_SUBTITLE =
  'Named paces stay inside the safety band. A manual calorie override warns instead of blocking.';
export const GOAL_FORM_FOOTNOTE =
  'The AI never invents numbers. Weekly check-ins keep the plan adaptive.';

/**
 * Where the pace slider would be, when the client has no date of birth on file: no figure is computed without a real
 * age (O464, O432, #595), and the coach is asked for the date instead.
 */
export const GOAL_FORM_NO_DOB = "Add the client's date of birth to set a calorie target.";

/** The slider's place: the ask for a date of birth when the client's on file gives no real age (O464). */
export const goalFormPaceHint = (
  dob: string | null | undefined,
  today?: Date,
): string | undefined => (ageYearsFromDob(dob, today) === null ? GOAL_FORM_NO_DOB : undefined);
