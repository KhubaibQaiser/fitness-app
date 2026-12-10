import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from './colors';
import { gdFontFace } from './font-family';
import { GdChartLayers } from './gd-chart-layers';
import {
  GD_CHART,
  gdChartCaption,
  gdChartLatest,
  gdChartMode,
  gdChartName,
} from './gd-chart-maths';
import { GdChartNote } from './gd-chart-note';
import { gdTextProps } from './gd-text-props';
import { gdTextStyle } from './text-style';
import { useGdChartDraw } from './use-gd-chart-draw';
import { useGlassDeckMode } from './use-glass-deck-mode';

export type GdWeighInChartProps = {
  /** Weigh-ins in kg, oldest first. Any count: fewer than two is a no-data state, more than eight keeps the latest eight. */
  weights: readonly number[];
  /** The kind's text colour for the end dot; `ink2` for an on-track client, `ink` with no family (9.18). */
  kind: 'flag' | 'over' | 'draft' | 'ink2' | 'ink';
  /** The plot's height in px; omit and it takes the free height of the card (Today). */
  plotHeight?: number;
  /** True once the card is on top: starts the draw-in. */
  drawn: boolean;
  /** Drawn already, with no wipe: the Clients card coming back from the client's page (Clients 7.8). */
  instant?: boolean;
  /** "latest X kg" at the caption's right. Clients leaves it out where the card's figure already says the weight (Clients 5.6). */
  latest?: boolean;
};

/**
 * The weigh-in chart, Today's subset (shared design.md 9.18): caption row, then the plot, or the no-data strip.
 * The accessible name sits on the trend block only. Time axis, goal line and range control are the client page's (later).
 */
export const GdWeighInChart = ({
  weights,
  kind,
  plotHeight,
  drawn,
  instant = false,
  latest: showLatest = true,
}: GdWeighInChartProps) => {
  const c = GLASS_DECK_COLORS[useGlassDeckMode()];
  const mode = gdChartMode(weights.length);
  const { size, onLayout, plotRef, plotStyle, parts } = useGdChartDraw(weights, drawn, instant);
  const label = gdTextStyle('smallLabel', 'phone');
  const latest = gdChartLatest(weights);
  const name = gdChartName(weights);
  const dotColor = c[kind];
  return (
    <View
      // Web reads `role` and `aria-label`; native needs `accessible` to read the block as one element.
      accessible={name !== null}
      accessibilityRole={name === null ? undefined : 'image'}
      accessibilityLabel={name ?? undefined}
      role={name === null ? undefined : 'img'}
      aria-label={name ?? undefined}
      style={{ flex: 1 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text {...gdTextProps(label, c.ink2)}>{gdChartCaption(weights.length)}</Text>
        {showLatest && mode === 'trend' && latest !== null ? (
          <Text {...gdTextProps(label, c.ink2)}>
            {'latest '}
            <Text {...gdTextProps({ ...label, ...gdFontFace('ui', 650) }, c.ink)}>{latest}</Text>
          </Text>
        ) : null}
      </View>
      {mode === 'trend' ? (
        <View
          ref={plotRef}
          onLayout={onLayout}
          style={[
            {
              flex: 1,
              minHeight: 48,
              marginTop: GD_CHART.plotMarginTop,
              marginEnd: GD_CHART.plotMarginRight,
              // A fixed plot: `flex: 0` would give a zero basis and the plot would fall to its minimum.
              ...(plotHeight === undefined
                ? null
                : { flexGrow: 0, flexShrink: 0, flexBasis: plotHeight }),
            },
            plotStyle,
          ]}
        >
          {size === null ? null : (
            <GdChartLayers
              weights={weights}
              width={size.width}
              height={size.height}
              ink={c.ink}
              rule={c.rule}
              dotColor={dotColor}
              parts={parts}
            />
          )}
        </View>
      ) : (
        <GdChartNote mode={mode} dotColor={dotColor} />
      )}
    </View>
  );
};
