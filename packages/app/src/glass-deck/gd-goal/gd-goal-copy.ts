import type { GoalPreset, GoalRate } from '@gymos/core/nutrition';
import { customTargetHelper, type PaceControlView } from '../../lib/pace-control';

const KCAL = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 });

/** The calorie slider's two ends, the TDEE end marked (shared 9.42). */
export const gdGoalEnds = (preset: GoalPreset, min: number, max: number): [string, string] => {
  if (preset === 'LOSE' || preset === 'RECOMP')
    return [KCAL.format(min), `${KCAL.format(max)} · TDEE`];
  if (preset === 'GAIN') return [`TDEE · ${KCAL.format(min)}`, KCAL.format(max)];
  return [KCAL.format(min), KCAL.format(max)];
};

/**
 * The helper line, or the warning it becomes, with its tone (shared 9.42; the words are `buildPaceControlView`'s).
 * `calm`: the helper never turns into the warning, which the screen says once in a banner (intake 5.8).
 */
export const gdGoalHelper = (
  pace: PaceControlView | null,
  preset: GoalPreset,
  emptyHint: string,
  calm = false,
): { tone: 'flag' | 'over' | null; text: string } => {
  if (pace === null) return { tone: null, text: emptyHint };
  if (calm && (pace.warning === 'floor' || pace.warning === 'beyond'))
    return { tone: null, text: customTargetHelper(pace.suggestedValue) };
  if (pace.warning === 'floor') return { tone: 'flag', text: pace.helper };
  if (pace.warning === 'beyond') return { tone: 'over', text: pace.helper };
  // The file's words for Maintain at TDEE (open point 52).
  if (pace.warning === 'none' && preset === 'MAINTAIN')
    return {
      tone: null,
      text: 'Maintain keeps calories at TDEE. Move the slider to set your own.',
    };
  return { tone: null, text: pace.helper };
};

export const gdGoalPace = (
  pace: Pick<PaceControlView, 'label' | 'nearestRate' | 'kcalOverridden'>,
  preset: GoalPreset | null,
  holdsAtMaintain: boolean,
): { pressed: GoalRate | null; label: string } => {
  if (pace.kcalOverridden) return { pressed: null, label: pace.label };
  if (holdsAtMaintain && preset === 'MAINTAIN') return { pressed: null, label: 'Maintain' };
  return { pressed: pace.nearestRate, label: pace.label };
};
