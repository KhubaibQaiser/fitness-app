'use client';

import type { CSSProperties } from 'react';
import { Text, View } from 'tamagui';
import type { ProgressSeries } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import { GdIcon, GdWeighInChart } from '@gymos/ui';
import { GdSegmented } from '../../../glass-deck/gd-segmented/gd-segmented';
import { AppLink } from '../../shell/app-link/app-link';
import type { ClientPageView } from '../client-page-view';
import { useClientPageChart } from '../use-client-page-chart';
import { ClientPageRoll } from './client-page-roll';

/** The rise of the figure in the arrival (7.1 step 3). */
const RISE_MS = 140;
/** The chart draws in 240 ms after its section starts (7.1 step 5, shared 9.18). */
const DRAW_DELAY_MS = 240;
/** Plot heights (5.5): 132; from 1024, 200. */
const PLOT = [132, 200] as const;

/**
 * Where the client stands (design 5.5): the metric, the shared weigh-in chart with the page's time axis, goal line,
 * range control and rolling caption, the pace sentence, and "Log weigh-in" when there is no weigh-in yet. Overview's
 * alone (v2): it folds away on leaving Overview (7.5).
 */
export const ClientPageFigure = ({
  v,
  series,
  units,
  desktop,
  rise,
  reduced,
  onSay,
  logWeighInHref,
}: {
  v: ClientPageView;
  series: ProgressSeries;
  units: UnitPrefs;
  desktop: boolean;
  rise: boolean;
  reduced: boolean;
  onSay: (words: string) => void;
  /** The vitals route: "Log weigh-in" is the app's link, so Next prefetches it in view and the move starts at once (O400). */
  logWeighInHref: string;
}) => {
  const c = useClientPageChart(series, units, reduced, onSay);
  const style: CSSProperties & { '--dl': string } = { '--dl': `${RISE_MS}ms` };
  return (
    <section className={rise ? 'r-fig in rise' : 'r-fig in'} aria-label="Weight" style={style}>
      {v.metric === null ? null : (
        <View className="metric">
          <span className="num">{v.metric.num}</span>
          <span className="unit">{v.metric.unit}</span>
          <Text className="cap">{v.metric.caption}</Text>
        </View>
      )}
      <View className="plotwrap">
        <GdWeighInChart
          weighIns={v.weighIns}
          kind={v.state.color}
          plotHeight={PLOT[desktop ? 1 : 0]}
          drawn
          latest={false}
          model={c.model}
          drawDelayMs={DRAW_DELAY_MS}
          caption={
            <span className="plotcap">
              <ClientPageRoll text={c.model === null ? 'Weigh-ins' : c.caption} />
            </span>
          }
          captionEnd={
            c.model === null || c.ranges.length === 0 ? null : (
              <View className="rng">
                <GdSegmented
                  variant="range"
                  label="Range of the chart"
                  items={c.ranges}
                  value={c.range}
                  onChange={c.onRange}
                />
              </View>
            )
          }
        />
      </View>
      {v.pace === null ? null : (
        <Text render="p" className="pace">
          {v.pace.map((p, i) =>
            p.bold === true ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>,
          )}
        </Text>
      )}
      {v.weighIns.length > 0 ? null : (
        <AppLink href={logWeighInHref} className="few-go">
          <GdIcon name="scale" color="currentColor" />
          Log weigh-in
        </AppLink>
      )}
    </section>
  );
};
