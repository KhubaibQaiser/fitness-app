import { formatWeight, type WeightUnit } from '@gymos/core/units';
import type { PaceControlView } from '../../lib/pace-control';

const NBSP = ' ';
// The same grouping as `lib/format` (en-PK), not the runtime's default locale (issue #201).
const KCAL = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });
const WEEKLY = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });

/**
 * The slider's value in words, as the kit sheet draws it: "Standard · 0.5 kg a week · 1,890 kcal a day".
 * At the floor it drops the pace name, as drawn: "0.85 kg a week · 1,500 kcal a day". The weekly change
 * is in the coach's unit; a pace with no change leaves that part out.
 */
export const paceValueText = (
  pace: Pick<PaceControlView, 'label' | 'value' | 'expectedWeeklyDeltaKg' | 'sexFloorKcal'>,
  unit: WeightUnit,
): string => {
  const weekly = formatWeight(Math.abs(pace.expectedWeeklyDeltaKg), unit, 2);
  const parts = [
    pace.value === pace.sexFloorKcal ? null : pace.label,
    weekly.value === 0 ? null : `${WEEKLY.format(weekly.value)}${NBSP}${weekly.unit} a week`,
    `${KCAL.format(pace.value)}${NBSP}kcal a day`,
  ];
  return parts.filter((part): part is string => part !== null).join(' · ');
};
