'use client';

import { View } from 'tamagui';
import { GdWeighInChart } from '@gymos/ui';
import type { ClientPageView } from './client-page-view';

/** The rise of the figure in the arrival (7.1 step 3). */
const RISE_MS = 140;

/**
 * Where the client stands (design 5.5): the metric, the weigh-in chart at the page's height (132, 200 from
 * 1024) and the pace sentence. The chart is the shared one (with its axes); the page's time axis, goal line and
 * range control are a later pull request.
 */
export const ClientPageFigure = ({
  v,
  desktop,
  rise,
}: {
  v: ClientPageView;
  desktop: boolean;
  rise: boolean;
}) => (
  <section
    className={rise ? 'r-fig in rise' : 'r-fig in'}
    aria-label="Weight"
    style={{ '--dl': `${RISE_MS}ms` } as never}
  >
    {v.metric === null ? null : (
      <View className="metric">
        <span className="num">{v.metric.num}</span>
        <span className="unit">kg</span>
        <span className="cap">{v.metric.caption}</span>
      </View>
    )}
    <View className="plotwrap">
      <GdWeighInChart
        weighIns={v.weighIns}
        kind={v.state.color}
        plotHeight={desktop ? 200 : 132}
        drawn
        latest={false}
      />
    </View>
    {v.pace === null ? null : (
      <p className="pace">
        {v.pace.map((p, i) =>
          p.bold === true ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>,
        )}
      </p>
    )}
  </section>
);
