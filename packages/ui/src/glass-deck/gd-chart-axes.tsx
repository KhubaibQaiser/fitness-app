import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { GD_CHART, type GdWeighIn } from './gd-chart-maths';
import { gdTextProps } from './gd-text-props';
import { gdTextStyle } from './text-style';
import { useGdChartAxes } from './use-gd-chart-axes';

/** Wide enough for "30 Sep 2025" at the largest text size the role allows; the label is centred in it. */
const DATE_SLOT = 120;

/**
 * The chart's axes (shared 9.18, ruled O313), drawn over the whole plot box around a `width` x `height` data
 * layer: the y axis line, a `rule` tick, `edge` grid line and bare kg label per tick value, and a `rule` tick and
 * date label per weigh-in under the baseline. Static: the draw-in clips only the data layer. Hidden from screen
 * readers; the chart block's name says the trend and its dates.
 */
export const GdChartAxes = ({
  weighIns,
  width,
  height,
  ink2,
  rule,
  edge,
}: {
  weighIns: readonly GdWeighIn[];
  width: number;
  height: number;
  ink2: string;
  rule: string;
  edge: string;
}) => {
  const { ticks, dates, onDateLayout } = useGdChartAxes(weighIns, width, height);
  const { gutter, labelWidth, xAxis, tick, labelTop, labelLine } = GD_CHART.axes;
  const label = gdTextProps(gdTextStyle('smallLabel', 'phone'), ink2);
  const style = [label.style, { fontVariant: ['tabular-nums' as const] }];
  const line = (d: string, stroke: string) => (
    <Path d={d} stroke={stroke} strokeWidth={1} fill="none" />
  );
  // Half-pixel offsets put each 1 px stroke on one row or column of pixels, as a CSS border would.
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: 'absolute', inset: 0 }}
    >
      <Svg
        style={{ position: 'absolute', top: 0, start: 0 }}
        width={gutter + width}
        height={height + xAxis}
      >
        {line(ticks.map((t) => `M${gutter} ${t.y + 0.5} H${gutter + width}`).join(' '), edge)}
        {line(
          [
            `M${gutter + 0.5} 0 V${height}`,
            ...ticks.map((t) => `M${gutter - tick} ${t.y + 0.5} H${gutter}`),
            ...dates.map((d) => `M${gutter + d.x + 0.5} ${height} V${height + tick}`),
          ].join(' '),
          rule,
        )}
      </Svg>
      {ticks.map((t) => (
        <View
          key={t.text}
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
            start: gutter + d.x - DATE_SLOT / 2,
            width: DATE_SLOT,
            top: height + labelTop,
            alignItems: 'center',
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
