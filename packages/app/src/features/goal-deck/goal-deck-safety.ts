import type { ClientDetail } from '@gymos/contracts';
import type { TargetWeightFloors } from '@gymos/core/nutrition';
import type { GoalPreview } from '../../lib/goal-preview';
import { lowTargetWarning } from '../../lib/low-target-weight';
import type { VitalUnits } from '../../lib/vital-reading';
import type { TaskFormBanner } from '../task-form/components/task-form-banners';

const KCAL = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const JUDGEMENT = 'Use clinical judgment. GymOS is not medical advice.';

export const goalFileBanners = (
  flags: ClientDetail['client']['medicalFlags'],
  noAge: boolean,
  firstName: string,
): TaskFormBanner[] => {
  const items: TaskFormBanner[] = [];
  const conditions = flags?.conditions ?? [];
  if (flags?.pregnant === true)
    items.push({
      key: 'pregnant',
      tone: 'flag',
      icon: 'warn',
      title: 'Pregnancy noted',
      sentence: `The planner will not generate a meal plan for this client. ${JUDGEMENT}`,
    });
  if (flags?.physicianClearanceRequired === true || conditions.length > 0)
    items.push({
      key: 'medical',
      tone: 'over',
      icon: 'heart',
      title:
        flags?.physicianClearanceRequired === true
          ? 'Physician clearance required'
          : 'Medical conditions noted',
      sentence: `${conditions.length > 0 ? `${conditions.join(', ')}. ` : ''}${JUDGEMENT}`,
    });
  if (noAge)
    items.push({
      key: 'dob',
      tone: 'over',
      icon: 'alert',
      title: 'No date of birth on file',
      sentence: `A calorie target needs ${firstName}'s age.`,
    });
  return items;
};

export const goalTargetBanners = (
  targetKg: number | null,
  floors: TargetWeightFloors | null,
  units: VitalUnits,
): TaskFormBanner[] => lowTargetWarning(targetKg, floors, units.weight);

export const goalPaceBanners = (
  preview: GoalPreview | null,
  sexFloorKcal: number | undefined,
): TaskFormBanner[] => {
  if (preview === null || sexFloorKcal === undefined) return [];
  const items: TaskFormBanner[] = [];
  if (preview.belowSexFloor)
    items.push({
      key: 'floor',
      tone: 'flag',
      icon: 'warn',
      title: `Below the ${KCAL.format(sexFloorKcal)} kcal minimum for this client`,
      sentence: 'This may not be healthy. Review at check-in.',
    });
  if (preview.beyondRecommended)
    items.push({
      key: 'beyond',
      tone: 'over',
      icon: 'alert',
      title: 'Beyond the recommended Aggressive pace',
      sentence: 'This may not be healthy for every client. Review at check-in.',
    });
  if (preview.paceAdjustment !== null)
    items.push({
      key: 'limited',
      tone: 'over',
      icon: 'alert',
      title: preview.paceAdjustment.title,
      sentence: preview.paceAdjustment.limit,
    });
  return items;
};
