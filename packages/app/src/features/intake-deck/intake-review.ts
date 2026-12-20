import { formatRestrictionLabel } from '@gymos/core/nutrition';
import type { UnitPrefs } from '@gymos/core/units';
import { ACTIVITY_LEVELS } from '../../lib/activity-levels';
import { formatDateWithYear } from '../../lib/format/dates';
import { formatBodyWeight, formatCircumference, formatHeight } from '../../lib/format/units';
import { GOAL_PRESET_OPTIONS } from '../../lib/goal-options';
import { ageYearsFromDob } from '../../lib/goal-preview';
import { intakeHeightCm, intakeMeasureCm, intakeTargetKg, intakeWeightKg } from './intake-numbers';
import type { IntakeCalc } from './intake-preview';
import { INTAKE_MEASURES, type IntakeStep, type IntakeValues } from './intake-values';
import { weeklyWords } from './intake-working';

export type ReviewRow = { name: string; value: string };
export type ReviewWell = { step: IntakeStep; title: string; rows: ReviewRow[] };

const joined = (codes: readonly string[]) => (codes.length === 0 ? 'None' : codes.join(', '));

/**
 * The review's four summary wells (design 5.12): key-value rows in the coach's units (5.21). The daily target,
 * protein and goal date are not repeated: the working beside the review says them.
 */
export const buildReview = (
  v: IntakeValues,
  calc: IntakeCalc | null,
  prefs: UnitPrefs,
  today: Date,
): ReviewWell[] => {
  const heightCm = intakeHeightCm(v);
  const weightKg = intakeWeightKg(v, prefs);
  const targetKg = intakeTargetKg(v, prefs);
  const level = ACTIVITY_LEVELS.find((a) => a.value === v.activity);
  const goal = GOAL_PRESET_OPTIONS.find((g) => g.value === v.goal);
  const pace = calc?.pace ?? null;
  const age = ageYearsFromDob(v.dob, today);
  // The age only when there is a real one (#595): never an assumed age.
  const dob =
    v.dob === '' ? '' : `${formatDateWithYear(v.dob)}${age === null ? '' : ` · ${age} yr`}`;
  const measures = INTAKE_MEASURES.flatMap(([key, label]) => {
    const cm = intakeMeasureCm(v, key, prefs);
    return cm === null ? [] : [{ name: label, value: formatCircumference(cm, prefs.length) }];
  });
  const diet = (prefix: string) =>
    joined(
      v.dietary.filter((r) => r.code.startsWith(prefix)).map((r) => formatRestrictionLabel(r.code)),
    );
  const preferred = joined(
    v.dietary
      .filter((r) => r.type === 'PREFERRED')
      .map((r) => r.note ?? formatRestrictionLabel(r.code)),
  );
  return [
    {
      step: 1,
      title: 'Client',
      rows: [
        { name: 'Name', value: v.name.trim() },
        { name: 'Sex', value: v.sex === 'F' ? 'Female' : v.sex === 'M' ? 'Male' : '' },
        { name: 'Date of birth', value: dob },
        { name: 'WhatsApp', value: v.phone.trim() },
        ...(v.email.trim() === '' ? [] : [{ name: 'Email', value: v.email.trim() }]),
      ],
    },
    {
      step: 2,
      title: 'Body and activity',
      rows: [
        { name: 'Height', value: heightCm === null ? '' : formatHeight(heightCm, v.heightUnit) },
        {
          name: 'Weight',
          value: weightKg === null ? '' : formatBodyWeight(weightKg, prefs.weight),
        },
        { name: 'Activity', value: level?.label ?? '' },
        ...measures,
      ],
    },
    {
      step: 3,
      title: 'Goal',
      rows: [
        { name: 'Goal', value: goal?.label ?? '' },
        {
          name: 'Target weight',
          value: targetKg === null ? '' : formatBodyWeight(targetKg, prefs.weight),
        },
        ...(pace === null || v.goal === 'MAINTAIN' || calc?.preview.safetyIssue != null
          ? []
          : [
              {
                name: 'Pace',
                value: `${pace.label} · ${weeklyWords(pace.expectedWeeklyDeltaKg, prefs.weight)}`,
              },
            ]),
      ],
    },
    {
      step: 4,
      title: 'Diet',
      rows: [
        { name: 'Severe allergies', value: diet('allergen:') },
        { name: 'Lifestyle', value: diet('religious:') },
        { name: 'Preferred foods', value: preferred },
      ],
    },
  ];
};
