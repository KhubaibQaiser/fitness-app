import { useState } from 'react';
import { toolsTdeeView } from '@gymos/app/features/tools-deck/tools-results';
import { GdGoal, type GdGoalProps } from '@gymos/app/glass-deck/gd-goal/gd-goal';

type Rate = Parameters<GdGoalProps['onRate']>[0];

/** Dev only (N3): the Goal part with its calorie slider, driven as Tools drives it; `&wait` leaves out the body. */
export const PartsGoal = ({ wait }: { wait: boolean }) => {
  const [preset, setPreset] = useState<GdGoalProps['preset']>('LOSE');
  const [rate, setRate] = useState<Rate>('STANDARD');
  const [target, setTarget] = useState<number | null>(null);
  const view = toolsTdeeView({
    weight: wait ? '' : '75',
    heightCm: '175',
    heightFt: '',
    heightIn: '',
    age: '30',
    sex: 'M',
    activity: 1.55,
    preset,
    rate,
    targetKcal: target,
    units: { weight: 'kg', height: 'cm', length: 'cm' },
    weeklyDeltaForRate: () => undefined,
  });
  return (
    <GdGoal
      pace={view.pace}
      preset={preset}
      onPreset={(p) => {
        setPreset(p);
        setRate('STANDARD');
        setTarget(null);
      }}
      onRate={(r) => {
        setRate(r);
        setTarget(null);
      }}
      onTarget={setTarget}
      tdeeKcal={view.tdeeKcal}
      weightUnit="kg"
      emptyHint="Enter weight, height and age to set a calorie target."
      desktop={false}
    />
  );
};
