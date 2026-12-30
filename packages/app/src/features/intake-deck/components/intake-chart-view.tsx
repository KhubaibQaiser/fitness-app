'use client';

import { View } from 'tamagui';
import { GdWeighInChart } from '@gymos/ui';
import { buildIntakeChart } from '../intake-chart';
import type { IntakeModel } from '../use-intake-screen';

const PLOT_HEIGHT = 112;

export const IntakeChart = ({ m }: { m: IntakeModel }) => {
  if (m.calc === null || m.today === null) return null;
  const { model, kind, start, end, note } = buildIntakeChart(
    m.values.goal,
    m.calc,
    m.prefs,
    m.today,
  );
  return (
    <View className="jcw">
      <GdWeighInChart
        key={model.name}
        weighIns={[]}
        model={model}
        kind={kind}
        plotHeight={PLOT_HEIGHT}
        drawn
        caption={
          <span className="jcap">
            {start.map((words) => (
              <span key={words}>{words}</span>
            ))}
          </span>
        }
        captionEnd={end === null ? null : <span className="jcap">{end}</span>}
      />
      {note === null ? null : <p className="jnote">{note}</p>}
    </View>
  );
};
