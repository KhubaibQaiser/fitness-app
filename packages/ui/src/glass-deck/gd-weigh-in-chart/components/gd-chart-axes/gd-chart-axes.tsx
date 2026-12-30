import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GD_CHART, type GdChartScale } from '../../../gd-chart-maths';
import type { GdChartDate } from '../../../gd-chart-model';
import { gdSvgPaint } from '../../../gd-svg-paint';
import { gdTextProps } from '../../../gd-text-props';
import { gdTextStyle } from '../../../text-style';
import { useGdChartAxes } from './use-gd-chart-axes';

/** Wide enough for "30 Sep 2025" at the largest text size the role allows; the label is centred in it. */
const DATE_SLOT = 120;

/**
 * The chart's axes (shared 9.18, ruled O313), drawn over the whole plot box around a `width` x `height` data
 * layer: the y axis line, a `rule` tick, `edge` grid line and bare kg label per tick value, and a `rule` tick and
 * date label at each given place under the baseline (a weigh-in each on Today and Clients). Static: the draw-in clips only the data layer. Hidden from screen
 * readers; the chart block's name says the trend and its dates.
 */
export const GdChartAxes = ({
  scale,
  dateLabels,
  width,
  height,
  ink2,
  rule,
  edge,
  below = 0,
}: {
  scale: GdChartScale;
  /**
   * A labelled tick at each `x`, in percent of the data layer's width; the label centred on it, or starting or
   * ending there (the client page's first and last time labels, shared 9.18).
   */
  dateLabels: readonly GdChartDate[];
  width: number;
  height: number;
  ink2: string;
  rule: string;
  edge: string;
  /** Room under the plot for Progress's weave: the dates move down by it and lose their ticks (client page 5.8). */
  below?: number;
}) => {
  const { ticks, dates, onDateLayout } = useGdChartAxes(scale, dateLabels, width, height);
  const { gutter, labelWidth, xAxis, tick, labelTop, labelLine } = GD_CHART.axes;
  const label = gdTextProps(gdTextStyle('smallLabel', 'phone'), ink2);
  const style = [label.style, { fontVariant: ['tabular-nums' as const] }];
  const line = (d: string, stroke: string) => (
    <Path d={d} {...gdSvgPaint({ stroke })} strokeWidth={1} fill="none" />
  );
  // Half-pixel offsets put each 1 px stroke on one row or column of pixels, as a CSS border would.
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', inset: 0 }}
      // Replaced on a range change, so a page fades it (client page 7.11, react-native-web's `dataSet`).
      {...{ dataSet: { gdq: 'fade' } }}
    >
      <Svg
        style={{ position: 'absolute', top: 0, start: 0 }}
        width={gutter + width}
        height={height + xAxis + below}
      >
        {line(ticks.map((t) => `M${gutter} ${t.y + 0.5} H${gutter + width}`).join(' '), edge)}
        {line(
          [
            `M${gutter + 0.5} 0 V${height}`,
            ...ticks.map((t) => `M${gutter - tick} ${t.y + 0.5} H${gutter}`),
            ...(below > 0
              ? []
              : dates.map((d) => `M${gutter + d.x + 0.5} ${height} V${height + tick}`)),
          ].join(' '),
          rule,
        )}
      </Svg>
      {ticks.map((t, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            start: 0,
            width: labelWidth,
            top: t.y - labelLine / 2,
            alignItems: 'flex-end',
          }}
        >
          <Text maxFontSizeMultiplier={label.maxFontSizeMultiplier} style={style}>
            {t.text}
          </Text>
        </View>
      ))}
      {dates.map((d, i) => (
        <View
          // Two weigh-ins can share a date, so the place keys the label.
          key={i}
          style={{
            position: 'absolute',
            start:
              gutter +
              d.x -
              (d.align === 'start' ? 0 : d.align === 'end' ? DATE_SLOT : DATE_SLOT / 2),
            width: DATE_SLOT,
            top: height + below + labelTop,
            alignItems:
              d.align === 'start' ? 'flex-start' : d.align === 'end' ? 'flex-end' : 'center',
            opacity: d.shown ? 1 : 0,
          }}
        >
          <Text
            onLayout={onDateLayout(i)}
            numberOfLines={1}
            maxFontSizeMultiplier={label.maxFontSizeMultiplier}
            style={style}
          >
            {d.text}
          </Text>
        </View>
      ))}
    </View>
  );
};
