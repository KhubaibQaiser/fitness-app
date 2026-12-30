'use client';

import { View } from 'tamagui';
import { GdWeighInChart } from '@gymos/ui';
import { GdSegmented } from '../../../../../glass-deck/gd-segmented/gd-segmented';
import type { ClientPageProgressModel } from '../../../use-client-page-progress';
import { ClientPageRoll } from '../../client-page-roll';

/** The plot's height (5.8): 176; from 1024, 264. The shared box adds the weave (6 + 14) and the time labels (22). */
const PLOT = [176, 264] as const;
const BELOW = 20 + 22;
/** The line draws in 240 ms after the section starts (7.11, Arrival). */
const DRAW_DELAY_MS = 240;

/**
 * Progress's figure block (design 5.8, `.qfig`): the caption that rolls or reads the check-in in hand, the range,
 * the shared chart with this page's layers and the weave, and over the plot and the weave the scrubber, a slider
 * named "Check-in shown on the chart" (9.1). From 1024 the block pins under the sections row (4).
 */
export const ClientPageProgressFigure = ({
  p,
  desktop,
}: {
  p: ClientPageProgressModel;
  desktop: boolean;
}) => {
  if (p.model === null) return null;
  const h = PLOT[desktop ? 1 : 0];
  const sl = p.slider;
  return (
    <View className="qfig">
      <View className="in qpb">
        <GdWeighInChart
          weighIns={[]}
          kind="ink"
          plotHeight={h + BELOW}
          drawn
          latest={false}
          model={p.model}
          drawDelayMs={DRAW_DELAY_MS}
          caption={
            <span className={p.hand === null ? 'plotcap qcap' : 'plotcap qcap on'}>
              {p.hand === null ? (
                <ClientPageRoll text={p.caption} />
              ) : (
                <span className="roll">
                  <span>
                    {p.hand.main}
                    {p.hand.change === null ? null : <small> · {p.hand.change}</small>}
                  </span>
                </span>
              )}
            </span>
          }
          captionEnd={
            p.ranges.length === 0 ? null : (
              <View className="rng">
                <GdSegmented
                  variant="range"
                  label="Range of the chart"
                  items={p.ranges}
                  value={p.range}
                  onChange={p.onRange}
                />
              </View>
            )
          }
        />
        <span
          ref={sl.ref}
          className="qscr"
          style={{ height: h + 20 }}
          role="slider"
          tabIndex={p.plotted ? 0 : -1}
          hidden={!p.plotted}
          aria-orientation="horizontal"
          aria-label="Check-in shown on the chart"
          aria-valuemin={1}
          aria-valuemax={sl.max}
          aria-valuenow={sl.now ?? 1}
          aria-valuetext={sl.text}
          aria-keyshortcuts="ArrowLeft ArrowRight Enter"
          onPointerMove={sl.onPointerMove}
          onPointerDown={sl.onPointerDown}
          onPointerLeave={sl.onPointerLeave}
          onClick={sl.onClick}
          onFocus={sl.onFocus}
          onBlur={sl.onBlur}
          onKeyDown={sl.onKeyDown}
        />
      </View>
    </View>
  );
};
