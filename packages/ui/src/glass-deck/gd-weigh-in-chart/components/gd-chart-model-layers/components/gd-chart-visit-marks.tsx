import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import type { GdPct } from '../../../../gd-chart-model';
import { gdSvgPaint } from '../../../../gd-svg-paint';

/** "Everything" marks (client page 5.8): a weigh-in outside a check-in is a 5 px hollow dot, a plan version a 7 px tick. */
const VISIT = 5;
const VISIT_RING = 1.5;
const PLAN_TICK = 7;
const PLAN_TICK_WIDTH = 1.5;

/**
 * The visits and plan ticks as two paths in one svg, however many there are (not a View each). A hollow dot is a ring
 * stroked inside its 5 px; a tick starts at its `x` like the mock's rule and stands on the plot's floor.
 */
export const GdChartVisitMarks = memo(function GdChartVisitMarks({
  visits,
  planTicks,
  width,
  height,
  ink2,
  g2f,
}: {
  visits: readonly GdPct[];
  planTicks: readonly number[];
  width: number;
  height: number;
  ink2: string;
  g2f: string;
}) {
  // The stroke is centred on the path, so the ring's path sits half a stroke inside the 5 px.
  const r = VISIT / 2 - VISIT_RING / 2;
  const dots = visits
    .map(([x, y]) => {
      const cx = (x / 100) * width;
      const cy = (y / 100) * height;
      return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    })
    .join('');
  const ticks = planTicks
    .map((x) => `M${(x / 100) * width + PLAN_TICK_WIDTH / 2} ${height - PLAN_TICK}V${height}`)
    .join('');
  return (
    <Svg
      style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
      width={width}
      height={height}
      pointerEvents="none"
    >
      <Path d={ticks} {...gdSvgPaint({ stroke: ink2 })} strokeWidth={PLAN_TICK_WIDTH} fill="none" />
      <Path d={dots} {...gdSvgPaint({ stroke: ink2, fill: g2f })} strokeWidth={VISIT_RING} />
    </Svg>
  );
});
