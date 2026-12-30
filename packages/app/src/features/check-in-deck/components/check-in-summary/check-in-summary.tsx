'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon, GdWeighInChart } from '@gymos/ui';
import { NBSP } from '../../../../lib/format/dates';
import { formatBodyWeight } from '../../../../lib/format/units';
import { checkInChart } from '../../check-in-chart';
import {
  adherenceWord,
  checkInDate,
  goalPaceFor,
  plannedPace,
  targetRows,
  weightParts,
} from '../../check-in-context';
import type { CheckInModel } from '../../use-check-in-screen';

const PLOT_HEIGHT = 112;

type CheckInSummaryModel = Pick<
  CheckInModel,
  'around' | 'desktop' | 'goal' | 'mode' | 'open' | 'plan' | 'row' | 'toggleOpen' | 'units'
>;

/**
 * The last check-in (design 5.3): the Tools results pane holding the check-in before this one; on the phone a
 * summary with a fold behind the round opener, on desktop the right column with the fold always open.
 */
export const CheckInSummary = ({ m }: { m: CheckInSummaryModel }) => {
  const foldId = useId();
  const headingId = useId();
  const before = m.around.before;
  const goal = m.goal;
  const finished = m.mode === 'done' || m.mode === 'edit';
  // The hero is the check-in before's own weight; an older row with no weight linked shows none (not a guess).
  const kg = before === null ? (goal?.startWeightKg ?? null) : (before.weightKg ?? null);
  const weight = kg === null ? null : weightParts(kg, m.units.weight);
  const label =
    before === null
      ? `Goal began · ${goal === null ? '' : checkInDate(goal.startDate)}`
      : `${finished ? 'Before' : 'Last check-in'} · ${checkInDate(before.scheduledFor)}`;
  const word = adherenceWord(before?.adherenceRating);
  const line =
    before === null ? 'Starting weight. No check-in yet.' : word === null ? '' : `${word} on plan`;
  const points = finished ? m.around.weighIns : m.around.weighIns.filter((p) => !p.isNew);
  const weeklyKg = goalPaceFor(goal, m.row);
  const chart = checkInChart(points, weeklyKg, m.units.weight);
  return (
    <View
      render="section"
      aria-labelledby={headingId}
      className={m.open || m.desktop ? 'res open' : 'res'}
    >
      <GlassDeckSurface depth="mid" radius={28} className="res-in">
        <Text render="h2" id={headingId} className="sr">
          {before === null ? 'Where the goal began' : 'The check-in before'}
        </Text>
        <View className="top">
          <View className="hero">
            <View className="hm">
              <Text className="hl sk">{label}</Text>
              <Text className="hn sk">
                {weight?.n ?? '—'}
                {weight === null ? null : <Text className="u">{`${NBSP}${weight.u}`}</Text>}
              </Text>
              <Text className="hsb sk">{line}</Text>
            </View>
            <View render="dl" className="side sk">
              {goal?.targetWeightKg != null ? (
                <View>
                  <Text render="dt">Goal</Text>
                  <Text render="dd">{formatBodyWeight(goal.targetWeightKg, m.units.weight)}</Text>
                </View>
              ) : null}
              {m.plan !== null ? (
                <View>
                  <Text render="dt">Plan</Text>
                  <Text render="dd">{targetRows(m.plan.targets)[0]?.v}</Text>
                </View>
              ) : null}
            </View>
          </View>
          {m.desktop ? null : (
            <button
              type="button"
              className="more"
              aria-expanded={m.open}
              aria-controls={foldId}
              aria-label={
                m.open ? 'Hide the trend, notes and targets' : 'Show the trend, notes and targets'
              }
              onClick={m.toggleOpen}
            >
              <span className="turn">
                <GdIcon name="down" color="currentColor" />
              </span>
            </button>
          )}
        </View>
        <View id={foldId} className="fold">
          <View>
            {chart === null ? null : (
              <View>
                <GdWeighInChart
                  key={chart.name}
                  weighIns={[]}
                  kind="ink"
                  plotHeight={PLOT_HEIGHT}
                  drawn
                  latest={false}
                  model={chart}
                  caption={null}
                />
                <span className="tcap">
                  <i>Weigh-ins</i>
                  {weeklyKg === null ? null : <i>Planned path</i>}
                </span>
              </View>
            )}
            {before?.coachNotes ? (
              <>
                <Text className="fh">Notes that week</Text>
                <Text className="fn">{before.coachNotes}</Text>
              </>
            ) : null}
            {m.plan !== null || goal !== null ? (
              <>
                <Text className="fh">
                  Targets now{m.plan === null ? '' : ` · plan v${m.plan.version}`}
                </Text>
                <View render="ul" className="kv">
                  {[
                    ...(m.plan === null ? [] : targetRows(m.plan.targets)),
                    ...(goal === null
                      ? []
                      : [
                          {
                            k: 'Planned pace',
                            v: plannedPace(goal.expectedWeeklyDeltaKg, m.units.weight),
                          },
                        ]),
                    ...(goal?.targetWeightKg == null
                      ? []
                      : [
                          {
                            k: 'Goal weight',
                            v: formatBodyWeight(goal.targetWeightKg, m.units.weight),
                          },
                        ]),
                  ].map((r) => (
                    <View render="li" key={r.k}>
                      <Text className="k">{r.k}</Text>
                      <Text className="v">{r.v}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}
          </View>
        </View>
      </GlassDeckSurface>
    </View>
  );
};
