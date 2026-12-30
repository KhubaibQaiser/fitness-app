import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GD_WEAVE, type GdWeave } from '../../../../../gd-chart-weave';
import { gdSvgPaint } from '../../../../../gd-svg-paint';
import { useGdWeavePaths } from './use-gd-weave-paths';

const thread = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/**
 * The weave (client page 5.8): 14 tall, 6 under the plot, on the plot's x scale, stretched to its width
 * (`preserveAspectRatio="none"`) with strokes that do not scale. Inside the data layer, so the draw-in uncovers it
 * with the line. Hidden from screen readers: the plot's name says the check-ins.
 */
export const GdChartWeaveThreads = memo(function GdChartWeaveThreads({
  weave,
  top,
  ink,
  ink2,
}: {
  weave: GdWeave;
  top: number;
  ink: string;
  ink2: string;
}) {
  const paths = useGdWeavePaths(weave);
  if (paths === null) return null;
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', start: 0, end: 0, top, height: GD_WEAVE.height }}
      // Replaced on a range change, so a page fades it (client page 7.11, react-native-web's `dataSet`).
      {...{ dataSet: { gdq: 'fade' } }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 100 ${GD_WEAVE.height}`}
        preserveAspectRatio="none"
        style={{ overflow: 'visible' }}
      >
        <Path
          d={paths.faint}
          {...gdSvgPaint({ stroke: ink2 })}
          strokeWidth={1}
          opacity={0.5}
          vectorEffect="non-scaling-stroke"
          {...thread}
        />
        <Path
          d={paths.b}
          {...gdSvgPaint({ stroke: ink2 })}
          strokeWidth={1.25}
          vectorEffect="non-scaling-stroke"
          {...thread}
        />
        <Path
          d={paths.a}
          {...gdSvgPaint({ stroke: ink })}
          strokeWidth={1.25}
          vectorEffect="non-scaling-stroke"
          {...thread}
        />
      </Svg>
    </View>
  );
});
