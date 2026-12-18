'use client';

import { View } from 'tamagui';
import type { ProgressSeries } from '@gymos/contracts';
import { GdIcon, GdWeighInChart } from '@gymos/ui';
import { GdSegmented } from '../../glass-deck/gd-segmented';
import { AppLink } from '../shell/app-link';
import type { ChartSection } from './client-page-chart';
import { ClientPageRoll } from './client-page-roll';
import type { ClientPageView } from './client-page-view';
import { useClientPageChart } from './use-client-page-chart';

/** The rise of the figure in the arrival (7.1 step 3). */
const RISE_MS = 140;
/** The chart draws in 240 ms after its section starts (7.1 step 5, shared 9.18). */
const DRAW_DELAY_MS = 240;
/** Plot heights (5.5): Overview 132, Journey 176; from 1024, 200 and 264. */
const PLOT = { overview: [132, 200], journey: [176, 264] } as const;

/**
 * Where the client stands (design 5.5): the metric, the shared weigh-in chart with the page's time axis, goal line,
 * range control and rolling caption, Journey's path ahead and legend, the pace sentence, and "Log weigh-in" when there
 * is no weigh-in yet. It stays mounted from Overview to Journey so the chart tweens between them (7.5).
 */
export const ClientPageFigure = ({
  v,
  series,
  section,
  desktop,
  rise,
  reduced,
  onSay,
  logWeighInHref,
}: {
  v: ClientPageView;
  series: ProgressSeries;
  section: ChartSection;
  desktop: boolean;
  rise: boolean;
  reduced: boolean;
  onSay: (words: string) => void;
  /** The vitals route: "Log weigh-in" is the app's link, so Next prefetches it in view and the move starts at once (O400). */
  logWeighInHref: string;
}) => {
  const c = useClientPageChart(series, section, reduced, onSay);
  return (
    <section
      className={['r-fig in', rise ? 'rise' : null, section === 'journey' ? 'jr' : null]
        .filter(Boolean)
        .join(' ')}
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
          plotHeight={PLOT[section][desktop ? 1 : 0]}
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
        {c.model === null || c.legend.length === 0 ? null : (
          <View className="lg" aria-hidden>
            {c.legend.map((l) => (
              <span key={l.id}>
                <i className={l.id} />
                {l.label}
              </span>
            ))}
          </View>
        )}
      </View>
      {v.pace === null ? null : (
        <p className="pace">
          {v.pace.map((p, i) =>
            p.bold === true ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>,
          )}
        </p>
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
