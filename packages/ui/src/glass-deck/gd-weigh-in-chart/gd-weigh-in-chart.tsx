import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { gdFontFace } from '../font-family';
import {
  GD_CHART,
  GD_CHART_KG,
  gdChartCaption,
  gdChartLatest,
  gdChartMode,
  gdChartName,
  gdChartScale,
  type GdChartUnits,
  type GdWeighIn,
} from '../gd-chart-maths';
import type { GdChartModel } from '../gd-chart-model';
import { GD_WEAVE } from '../gd-chart-weave';
import { gdTextProps } from '../gd-text-props';
import { gdTextStyle } from '../text-style';
import { useGdColors } from '../use-gd-colors';
import { GdChartAxes } from './components/gd-chart-axes/gd-chart-axes';
import { GdChartLayers } from './components/gd-chart-layers';
import { GdChartModelLayers } from './components/gd-chart-model-layers/gd-chart-model-layers';
import { GdChartNote } from './components/gd-chart-note/gd-chart-note';
import { useGdChartDraw } from './use-gd-chart-draw';

/** Today's and Clients' scale: the drawn weights (9.18). */
const indexScale = (weighIns: readonly GdWeighIn[], { perKg }: GdChartUnits) => {
  const w = weighIns.slice(-GD_CHART.maxPoints).map((x) => x.kg);
  const { lo, span } = gdChartScale(w);
  return {
    lo: lo * perKg,
    span: span * perKg,
    low: Math.min(...w) * perKg,
    high: Math.max(...w) * perKg,
  };
};

/** Today's and Clients' dates: one per drawn weigh-in, one step apart (O313). Drawn only in trend mode (two or more), so `w.length - 1` is never 0 (gd-chart-maths.test.ts: one weigh-in is mode "one"). */
const indexDates = (weighIns: readonly GdWeighIn[]) => {
  const w = weighIns.slice(-GD_CHART.maxPoints);
  return w.map((x, i) => ({ x: (i / (w.length - 1)) * 100, text: x.date }));
};

export type GdWeighInChartProps = {
  /**
   * Weigh-ins oldest first, each a weight in kg and its date as the x axis prints it ("4 Nov"). Any count: fewer
   * than two is a no-data state, more than eight keeps the latest eight.
   */
  weighIns: readonly GdWeighIn[];
  units?: GdChartUnits;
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
  /**
   * The client page's chart (9.18, "On the client page"): weigh-ins placed in time, the goal line and Journey's path
   * ahead, worked out by the page as one model it can tween. Given, it replaces the index-spaced trend and its dates.
   */
  model?: GdChartModel | null;
  /** The caption row's left part in place of "Last N weigh-ins" (the page's rolling caption). */
  caption?: ReactNode;
  /** The caption row's right part in place of "latest X kg" (the page's range control). */
  captionEnd?: ReactNode;
  /** The draw-in's delay in ms (9.18: 120; the client page draws 240 ms after its section starts). */
  drawDelayMs?: number;
};

/**
 * The weigh-in chart, Today's subset (shared design.md 9.18): caption row, then the plot box, or the no-data strip.
 * The plot box holds the axes (ruled O313: kg ticks on the left, a date per weigh-in below) around the data layer,
 * which alone draws in. The accessible name sits on the trend block only. Goal line and range control are the
 * client page's (later).
 */
export const GdWeighInChart = ({
  weighIns,
  units = GD_CHART_KG,
  kind,
  plotHeight,
  drawn,
  instant = false,
  latest: showLatest = true,
  model = null,
  caption,
  captionEnd,
  drawDelayMs,
}: GdWeighInChartProps) => {
  const c = useGdColors();
  const mode = model === null ? gdChartMode(weighIns.length) : 'trend';
  // Progress's weave sits between the plot and the time labels (client page 5.8): 6 + 14 more under the plot.
  const below = model?.weave == null ? 0 : GD_WEAVE.gap + GD_WEAVE.height;
  const { size, onLayout, plotRef, plotStyle, parts } = useGdChartDraw(
    weighIns,
    drawn,
    instant,
    drawDelayMs,
    below,
  );
  const label = gdTextStyle('smallLabel', 'phone');
  const latest = gdChartLatest(weighIns, units);
  const name = model === null ? gdChartName(weighIns, units) : model.name;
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
        {caption === undefined ? (
          <Text {...gdTextProps(label, c.ink2)}>{gdChartCaption(weighIns.length)}</Text>
        ) : (
          caption
        )}
        {captionEnd !== undefined ? (
          captionEnd
        ) : showLatest && mode === 'trend' && latest !== null ? (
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
              { position: 'absolute', top: 0, start: gutter, end: 0, bottom: xAxis + below },
              plotStyle,
            ]}
          >
            {size === null ? null : model !== null ? (
              <GdChartModelLayers
                model={model}
                width={size.width}
                height={size.height}
                ink={c.ink}
                ink2={c.ink2}
                rule={c.rule}
                dotColor={dotColor}
                g2f={c.g2f}
                lens={c.lens}
              />
            ) : (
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
              scale={model?.scale ?? indexScale(weighIns, units)}
              dateLabels={model?.dates ?? indexDates(weighIns)}
              width={size.width}
              height={size.height}
              ink2={c.ink2}
              rule={c.rule}
              edge={c.edge}
              below={below}
            />
          )}
        </View>
      ) : (
        <GdChartNote mode={mode} dotColor={dotColor} />
      )}
    </View>
  );
};
