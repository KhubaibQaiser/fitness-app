'use client';

import { View } from 'tamagui';
import { formatBodyWeight } from '../../../lib/format/units';
import type { GoalForm } from '../use-goal-form';

export const GoalStartRow = ({ m }: { m: GoalForm }) => (
  <View className="setr">
    <span>
      <b>Start weight</b>
      <small>{m.startSource}</small>
    </span>
    <span className="end">
      <b>{m.startKg === null ? '' : formatBodyWeight(m.startKg, m.units.weight)}</b>
      <button type="button" className="tb" aria-label="Change start weight" onClick={m.openStart}>
        Change
      </button>
    </span>
  </View>
);
