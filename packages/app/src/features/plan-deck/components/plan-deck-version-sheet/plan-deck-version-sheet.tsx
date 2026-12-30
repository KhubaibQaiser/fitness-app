'use client';

import { useRef } from 'react';
import { View } from 'tamagui';
import { GdWeighInChart } from '@gymos/ui';
import { GdSheet } from '../../../../glass-deck/gd-sheet/gd-sheet';
import type { PlanDeckVersionModel } from '../../use-plan-deck-version';
import { PlanDeckChip } from '../plan-deck-chip';
import { PlanDeckLive } from '../plan-deck-live';
import { PlanDeckVersionMeals } from './components/plan-deck-version-meals';

const PLOT_HEIGHT = 140;

export const PlanDeckVersionSheet = ({ v }: { v: PlanDeckVersionModel }) => {
  const close = useRef<HTMLButtonElement | null>(null);
  const s = v.shown;
  if (s === null) return null;
  return (
    <GdSheet
      open={v.open}
      onClose={v.close}
      title={s.name}
      titleMark={s.chip === null ? undefined : <PlanDeckChip chip={s.chip} />}
      hint={s.hint}
      initialFocus={close}
      pinnedFoot
    >
      <View className="gd-pls">
        <PlanDeckLive say={v.say} />
        <View className="sh-b ver">
          {s.chart === null ? null : (
            <>
              <p className="sh-h">{`Weight, ${s.unit}`}</p>
              <View className="plot">
                <GdWeighInChart
                  weighIns={s.chart.weighIns}
                  kind="ink"
                  plotHeight={PLOT_HEIGHT}
                  drawn={v.open}
                  latest={false}
                  model={s.chart.model}
                  caption={null}
                />
              </View>
            </>
          )}
          {s.chart?.legend == null ? null : (
            <View className="lg">
              <span>
                <i />
                {s.chart.legend}
              </span>
              {s.planned ? (
                <span>
                  <i className="l2" />
                  the goal&apos;s pace
                </span>
              ) : null}
            </View>
          )}
          <ul className="kv">
            {s.facts.map((f) => (
              <li key={f.label}>
                {f.label === '' ? null : <span>{f.label}</span>}
                <b className={f.flag === true ? 'flg' : undefined}>{f.value}</b>
              </li>
            ))}
          </ul>
          {s.adherence.bars.length === 0 ? null : (
            <>
              <p className="sh-h">{s.adherence.heading}</p>
              <View
                className="adh"
                role="img"
                aria-label={`Adherence by check-in: ${s.adherence.bars.join(', ')} out of 5`}
              >
                {s.adherence.bars.map((rating, i) => (
                  <span key={i}>
                    <i style={{ height: rating * 6 }} />
                    {rating}
                  </span>
                ))}
              </View>
            </>
          )}
          <p className="sh-h">What the client ate</p>
          <PlanDeckVersionMeals
            meals={s.meals}
            error={v.mealsError}
            onRetry={() => {
              close.current?.focus();
              v.onRetry();
            }}
          />
        </View>
        <View className="row2">
          <button ref={close} type="button" className="act quiet" onClick={v.close}>
            Close
          </button>
        </View>
      </View>
    </GdSheet>
  );
};
