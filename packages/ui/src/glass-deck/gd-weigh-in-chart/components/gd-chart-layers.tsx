import { useId, type ComponentType } from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';
import type { AnimatedProps } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  GD_CHART,
  GD_HALO_OPACITY,
  gdAreaPath,
  gdChartPixels,
  gdChartPoints,
  gdHaloColor,
  gdLinePath,
} from '../../gd-chart-maths';
import { gdSvgPaint } from '../../gd-svg-paint';

export type GdChartParts = {
  /** The line and the area as components with their props, so native can pass animated ones (draw-in). */
  Line?: ComponentType<Record<string, unknown>>;
  lineProps?: Record<string, unknown>;
  Area?: ComponentType<Record<string, unknown>>;
  areaProps?: Record<string, unknown>;
} & GdChartDotParts;

/** The animated handle belongs to the animated wrapper, while the plain View gets a regular style. */
type GdChartDotParts =
  | { Dot?: undefined; dotStyle?: ViewProps['style'] }
  | { Dot: ComponentType<AnimatedProps<ViewProps>>; dotStyle?: AnimatedProps<ViewProps>['style'] };

/**
 * The trend's layers in a measured plot (9.18): the area (a vertical gradient of `ink`, .12 to 0), the baseline,
 * the line, and the end dot as a View (not a zero-length stroke). Drawn in pixels from the measured size, so no
 * non-scaling stroke is needed. `dotColor` is the kind's text colour as `#rrggbb`.
 */
export const GdChartLayers = ({
  weights,
  width,
  height,
  ink,
  rule,
  dotColor,
  parts = {},
}: {
  weights: readonly number[];
  width: number;
  height: number;
  ink: string;
  rule: string;
  dotColor: string;
  parts?: GdChartParts;
}) => {
  const id = useId();
  const px = gdChartPixels(gdChartPoints(weights), width, height);
  const last = px[px.length - 1];
  if (last === undefined) throw new Error('GdChartLayers: no points');
  const { Line = Path, lineProps, Area = Path, areaProps, Dot, dotStyle } = parts;
  const dot = GD_CHART.dot;
  const halo = dot + 2 * GD_CHART.halo;
  const dotPosition: ViewStyle = {
    position: 'absolute',
    top: last.y - halo / 2,
    start: last.x - halo / 2,
    width: halo,
    height: halo,
  };
  const dotContents = (
    <>
      <View
        style={{
          width: halo,
          height: halo,
          borderRadius: halo / 2,
          backgroundColor: gdHaloColor(dotColor),
          opacity: GD_HALO_OPACITY,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: GD_CHART.halo,
          start: GD_CHART.halo,
          width: dot,
          height: dot,
          borderRadius: dot / 2,
          backgroundColor: dotColor,
        }}
      />
    </>
  );

  return (
    <>
      <Svg
        style={{ position: 'absolute', inset: 0 }}
        width={width}
        height={height}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset={0}
              {...gdSvgPaint({ stopColor: ink })}
              stopOpacity={GD_CHART.areaOpacityTop}
            />
            <Stop offset={1} {...gdSvgPaint({ stopColor: ink })} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Area d={gdAreaPath(px, width, height)} fill={`url(#${id})`} {...areaProps} />
        <Path
          d={`M0 ${height} H${width}`}
          {...gdSvgPaint({ stroke: rule })}
          strokeWidth={GD_CHART.baselineStroke}
          fill="none"
        />
        <Line
          d={gdLinePath(px)}
          {...gdSvgPaint({ stroke: ink })}
          strokeWidth={GD_CHART.lineStroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          {...lineProps}
        />
      </Svg>
      {Dot === undefined ? (
        <View style={[dotPosition, dotStyle]}>{dotContents}</View>
      ) : (
        <Dot style={[dotPosition, dotStyle]}>{dotContents}</Dot>
      )}
    </>
  );
};
