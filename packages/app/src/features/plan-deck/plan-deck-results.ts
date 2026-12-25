import type { PlanResult, WeightUnit } from '@gymos/contracts';
import { ADAPTIVE } from '@gymos/core/nutrition';
import { formatWeight } from '@gymos/core/units';
import { daysAgo, formatDate, NBSP } from '../../lib/format/dates';
import { changeWords, paceWords } from '../check-in-deck/weight-progress-words';

const lowerFirst = (text: string): string => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

const weightWords = (
  { progress: { change, pace }, enoughData, tooEarlyToTell, goal }: PlanResult,
  unit: WeightUnit,
): string => {
  if (pace === null)
    return change === null ? 'not enough weigh-ins yet' : lowerFirst(changeWords(change, unit));
  const words = paceWords(pace, unit, false).slice(0, -1);
  const said = lowerFirst(words.map((w) => w.t).join(''));
  if (!enoughData) return `${said}, early estimate`;
  if (tooEarlyToTell) return `${said}, too early to tell`;
  const planned = goal?.expectedWeeklyDeltaKg ?? 0;
  if (planned === 0 || words.length === 1) return said;
  const against = planned < 0 === pace.kgPerWeek < 0 ? '' : planned < 0 ? ' down' : ' up';
  const about = goal?.estimated === true ? 'about ' : '';
  return `${said}, planned ${about}${formatWeight(Math.abs(planned), unit, 2).value.toFixed(2)}${against}`;
};

const OLD_AFTER_DAYS = ADAPTIVE.windowDays + ADAPTIVE.windowGraceDays;

const oldWeighIn = ({ weighIns, to }: PlanResult, now: Date): string[] => {
  const last = weighIns.at(-1);
  if (last === undefined) return [];
  const old = daysAgo(last.date, now) - (to === null ? 0 : daysAgo(to, now)) > OLD_AFTER_DAYS;
  return old ? [`last weigh-in ${formatDate(last.date).replaceAll(' ', NBSP)}`] : [];
};

export const planResultWords = (
  result: PlanResult,
  unit: WeightUnit,
  now: Date = new Date(),
): string =>
  [
    ...(result.rapidLoss ? ['rapid weight loss'] : []),
    weightWords(result, unit),
    ...oldWeighIn(result, now),
    ...(result.adherence === null ? [] : [`adherence ${result.adherence.toFixed(1)} of 5`]),
  ].join(' · ');
