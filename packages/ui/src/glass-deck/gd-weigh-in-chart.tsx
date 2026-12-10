import { Text, View } from 'react-native';
import { GLASS_DECK_COLORS } from './colors';
import { gdFontFace } from './font-family';
import { GdChartAxes } from './gd-chart-axes';
import { GdChartLayers } from './gd-chart-layers';
import {
  GD_CHART,
  gdChartCaption,
  gdChartLatest,
  gdChartMode,
  gdChartName,
  type GdWeighIn,
} from './gd-chart-maths';
import { GdChartNote } from './gd-chart-note';
import { gdTextProps } from './gd-text-props';
import { gdTextStyle } from './text-style';
import { useGdChartDraw } from './use-gd-chart-draw';
import { useGlassDeckMode } from './use-glass-deck-mode';

export type GdWeighInChartProps = {
  /**
   * Weigh-ins oldest first, each a weight in kg and its date as the x axis prints it ("4 Nov"). Any count: fewer
   * than two is a no-data state, more than eight keeps the latest eight.
   */
  weighIns: readonly GdWeighIn[];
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
 * The weigh-in chart, Today's subset (shared design.md 9.18): caption row, then the plot box, or the no-data strip.
 * The plot box holds the axes (ruled O313: kg ticks on the left, a date per weigh-in below) around the data layer,
 * which alone draws in. The accessible name sits on the trend block only. Goal line and range control are the
 * client page's (later).
 */
export const GdWeighInChart = ({
  weighIns,
  kind,
  plotHeight,
  drawn,
  instant = false,
  latest: showLatest = true,
}: GdWeighInChartProps) => {
  const c = GLASS_DECK_COLORS[useGlassDeckMode()];
  const mode = gdChartMode(weighIns.length);
  const { size, onLayout, plotRef, plotStyle, parts } = useGdChartDraw(weighIns, drawn, instant);
  const label = gdTextStyle('smallLabel', 'phone');
  const latest = gdChartLatest(weighIns);
  const name = gdChartName(weighIns);
  const { gutter, xAxis } = GD_CHART.axes;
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
        <Text {...gdTextProps(label, c.ink2)}>{gdChartCaption(weighIns.length)}</Text>
        {showLatest && mode === 'trend' && latest !== null ? (
          <Text {...gdTextProps(label, c.ink2)}>
            {'latest '}
            <Text {...gdTextProps({ ...label, ...gdFontFace('ui', 650) }, c.ink)}>{latest}</Text>
          </Text>
        ) : null}
      </View>
      {mode === 'trend' ? (
        <View
          style={{
            flex: 1,
            minHeight: 48,
            marginTop: GD_CHART.plotMarginTop,
            marginEnd: GD_CHART.plotMarginRight,
            // A fixed plot: `flex: 0` would give a zero basis and the plot would fall to its minimum.
            ...(plotHeight === undefined
              ? null
              : { flexGrow: 0, flexShrink: 0, flexBasis: plotHeight }),
          }}
        >
          <View
            ref={plotRef}
            onLayout={onLayout}
            style={[
              { position: 'absolute', top: 0, start: gutter, end: 0, bottom: xAxis },
              plotStyle,
            ]}
          >
            {size === null ? null : (
              <GdChartLayers
                weights={weighIns.map((w) => w.kg)}
                width={size.width}
                height={size.height}
                ink={c.ink}
                rule={c.rule}
                dotColor={dotColor}
                parts={parts}
              />
            )}
          </View>
          {size === null ? null : (
            <GdChartAxes
              weighIns={weighIns}
              width={size.width}
              height={size.height}
              ink2={c.ink2}
              rule={c.rule}
              edge={c.edge}
            />
          )}
        </View>
      ) : (
        <GdChartNote mode={mode} dotColor={dotColor} />
      )}
    </View>
  );
};
