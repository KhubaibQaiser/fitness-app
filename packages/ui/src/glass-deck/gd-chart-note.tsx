import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from './colors';
import {
  GD_CHART,
  GD_HALO_OPACITY,
  gdChartNote,
  gdHaloColor,
  type GdChartMode,
} from './gd-chart-maths';
import { GdDashedLine } from './gd-dashed-line';
import { gdTextProps } from './gd-text-props';
import { GD_RADIUS } from './radii';
import { gdTextStyle } from './text-style';
import { GLASS_TINTS } from './tuning';
import { useGlassDeckMode } from './use-glass-deck-mode';

/**
 * The no-data plot (9.18): a 72 px strip with a dashed line at mid-height and a note pill on it; with one
 * weigh-in its dot sits at the line's start. No clip, no draw-in, no accessible name of its own: the note is read as text.
 * `dotColor` is the kind's text colour as `#rrggbb`. `height` can be taller on Today's card (never under 72).
 */
export const GdChartNote = ({
  mode,
  dotColor,
  height = GD_CHART.noData.height,
}: {
  mode: Exclude<GdChartMode, 'trend'>;
  dotColor: string;
  height?: number;
}) => {
  const m = useGlassDeckMode();
  const c = GLASS_DECK_COLORS[m];
  const [padY, padX] = GD_CHART.noData.pillPadding;
  const h = Math.max(height, GD_CHART.noData.height);
  const dot = GD_CHART.dot;
  const halo = dot + 2 * GD_CHART.halo;
  return (
    <View
      style={{
        height: h,
        marginTop: GD_CHART.plotMarginTop,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <GdDashedLine color={c.ink2} opacity={GD_CHART.noData.dashOpacity} />
      {mode === 'one' ? (
        <View
          style={{
            position: 'absolute',
            top: h / 2 - halo / 2,
            start: -halo / 2,
            width: halo,
            height: halo,
            borderRadius: halo / 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            style={{
              position: 'absolute',
              width: halo,
              height: halo,
              borderRadius: halo / 2,
              backgroundColor: gdHaloColor(dotColor),
              opacity: GD_HALO_OPACITY,
            }}
          />
          <View
            style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: dotColor }}
          />
        </View>
      ) : null}
      <View
        style={{
          paddingVertical: padY,
          paddingHorizontal: padX,
          borderRadius: GD_RADIUS.notePill,
          backgroundColor: GLASS_TINTS[m].field,
          borderWidth: 1,
          borderColor: c.edge,
        }}
      >
        <Text {...gdTextProps(gdTextStyle('chartNotePill', 'phone'), c.ink2)}>
          {gdChartNote(mode)}
        </Text>
      </View>
    </View>
  );
};
