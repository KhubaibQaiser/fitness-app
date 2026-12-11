import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { hexWithAlpha } from './color-mix';
import { GD_CHART, GD_HALO_OPACITY, gdHaloColor } from './gd-chart-maths';
import type { GdChartModel, GdPct } from './gd-chart-model';
import { gdTextProps } from './gd-text-props';
import { gdTextStyle } from './text-style';

/** The goal line's dash colour is `ink-2` at 60% (shared 9.18); its label keeps full `ink-2`. */
const GOAL_LINE_MIX = 0.6;
/** The label goes under the line when the line is in the plot's top 22%. */
const GOAL_LABEL_FLIP = 22;
const GOAL_LABEL_GAP = 3;
const MARK = 6;
const LABEL_LINE = 16;

/**
 * The client page's layers of the weigh-in chart (shared 9.18, "On the client page"), drawn from a model in percent
 * of a measured `width` x `height` data layer: the area (Today's gradient, O200), the baseline (`rule`), Journey's
 * planned path (1 px `ink-2`, dotted 2 4) and path from here (1.5 px `ink`, dashed 5 5), the line, the goal line
 * with its label, the quarter marks, the hollow goal dot and the end dot placed at the last weigh-in in time.
 */
export const GdChartModelLayers = ({
  model: m,
  width,
  height,
  ink,
  ink2,
  rule,
  dotColor,
}: {
  model: GdChartModel;
  width: number;
  height: number;
  ink: string;
  ink2: string;
  rule: string;
  dotColor: string;
}) => {
  const id = useId();
  const X = (p: GdPct) => (p[0] / 100) * width;
  const Y = (p: GdPct) => (p[1] / 100) * height;
  const line = m.line.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p)} ${Y(p)}`).join(' ');
  const first = m.line[0];
  const last = m.line[m.line.length - 1];
  if (first === undefined || last === undefined) throw new Error('GdChartModelLayers: no line');
  const seg = ([a, b]: readonly [GdPct, GdPct]) => `M${X(a)} ${Y(a)} L${X(b)} ${Y(b)}`;
  const dot = GD_CHART.dot;
  const halo = dot + 2 * GD_CHART.halo;
  const goalTop = (m.goalY / 100) * height;
  const label = gdTextProps(gdTextStyle('smallLabel', 'phone'), ink2);
  const at = (p: GdPct, size: number) => ({
    position: 'absolute' as const,
    top: Y(p) - size / 2,
    start: X(p) - size / 2,
    width: size,
    height: size,
    borderRadius: size / 2,
  });
  return (
    <>
      <Svg
        style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
        width={width}
        height={height}
        pointerEvents="none"
      >
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={ink} stopOpacity={GD_CHART.areaOpacityTop} />
            <Stop offset={1} stopColor={ink} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={`${line} L${X(last)} ${height} L${X(first)} ${height} Z`} fill={`url(#${id})`} />
        <Path
          d={`M0 ${height} H${width}`}
          stroke={rule}
          strokeWidth={GD_CHART.baselineStroke}
          fill="none"
        />
        <Path
          d={seg(m.planned)}
          stroke={ink2}
          strokeWidth={1}
          strokeDasharray="2 4"
          strokeLinecap="round"
          fill="none"
          opacity={m.journey}
        />
        <Path
          d={seg(m.fromHere)}
          stroke={ink}
          strokeWidth={GD_CHART.lineStroke}
          strokeDasharray="5 5"
          strokeLinecap="round"
          fill="none"
          opacity={m.journey}
        />
        <Path
          d={line}
          stroke={ink}
          strokeWidth={GD_CHART.lineStroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          start: 0,
          end: 0,
          top: goalTop,
          height: 0,
          borderTopWidth: 1,
          borderStyle: 'dashed',
          borderColor: hexWithAlpha(ink2, GOAL_LINE_MIX),
          opacity: m.goalOpacity,
        }}
      >
        <Text
          numberOfLines={1}
          {...label}
          style={[
            label.style,
            { position: 'absolute', start: 0, width: 200 },
            m.goalY < GOAL_LABEL_FLIP
              ? { top: GOAL_LABEL_GAP }
              : { top: -GOAL_LABEL_GAP - LABEL_LINE - 1 },
          ]}
        >
          {m.goalLabel}
        </Text>
      </View>
      {m.marks.map((p, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={[at(p, MARK), { backgroundColor: ink2, opacity: m.journey }]}
        />
      ))}
      <View
        pointerEvents="none"
        style={[at(m.goalDot, dot), { borderWidth: 2, borderColor: ink, opacity: m.journey }]}
      />
      <View pointerEvents="none" style={at(m.dot, halo)}>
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
      </View>
    </>
  );
};
