'use client';

import { Text, View, type ViewStyle } from 'react-native';
import type { RosterRow } from '@gymos/contracts';
import { GdIcon, GdWeighInChart, type GdBreakpoint } from '@gymos/ui';
import { GdPressable } from '../../glass-deck/gd-pressable';
import { GdSkeletonBlock } from '../../glass-deck/gd-skeleton-block';
import { gdText } from '../../glass-deck/gd-text';
import { CLIENTS_CARD_WEIGH_INS_FAILED } from './clients-card-copy';
import { ClientsCardDetails } from './clients-card-details';
import { CLIENTS_WORDS } from './clients-copy';
import { clientsText } from './clients-type';
import { useClientsCard } from './use-clients-card';

const web = (css: Record<string, string | number>): ViewStyle => css;
/** The chart's place while its series loads: the caption line, the gap and the 112 px plot (5.6). */
const CHART_HEIGHT = 16 + 8 + 112;

/**
 * The client's card, its content (design.md 5.5): the strip says the status, the sentence what it means, one
 * figure, then the weigh-in chart, then the rest in one well. Each fact once. The glass is the stage's.
 */
export const ClientsCard = ({
  row,
  today,
  bp,
  pad,
  instant,
}: {
  row: RosterRow;
  today: string;
  bp: GdBreakpoint;
  pad: number;
  /** The chart is drawn already, with no draw-in: the card is back from the client's page (7.8). */
  instant: boolean;
}) => {
  const { c, view, weights, failed, retry } = useClientsCard(row, today);
  const { strip, figure } = view;
  return (
    <View
      role="article"
      aria-label={row.name}
      style={{ paddingHorizontal: pad, paddingBottom: pad }}
    >
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {strip === null ? null : (
          <>
            {strip.icon === null ? null : (
              <GdIcon name={strip.icon} use="kind" color={c[strip.color]} />
            )}
            <Text
              style={[
                gdText('kindLabel', bp),
                { color: c[strip.color] },
                web({ whiteSpace: 'nowrap' }),
              ]}
            >
              {strip.label}
            </Text>
          </>
        )}
      </View>
      <Text
        numberOfLines={2}
        style={[
          gdText('cardName', bp),
          { color: c.ink, marginTop: 4 },
          web({ overflowWrap: 'anywhere' }),
        ]}
        {...({ title: row.name } as object)}
      >
        {row.name}
      </Text>
      {view.sentence === null ? null : (
        <Text
          style={[
            gdText('body', bp),
            { color: c.ink2, marginTop: 8 },
            web({ maxWidth: '36ch', textWrap: 'pretty' }),
          ]}
        >
          {view.sentence}
        </Text>
      )}
      {figure === null ? null : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            columnGap: 8,
            marginTop: 16,
          }}
        >
          <Text style={[gdText('cardFigure', bp), { color: c.ink }]}>{figure.num}</Text>
          <Text style={[gdText('cardUnit', bp), { color: c.ink }]}>{figure.unit}</Text>
          {figure.caption === null ? null : (
            <Text style={[gdText('caption', bp), { color: c.ink2 }]}>{figure.caption}</Text>
          )}
        </View>
      )}
      <View style={{ marginTop: 16 }}>
        {weights !== undefined ? (
          <GdWeighInChart
            weighIns={weights}
            kind={strip?.color ?? 'ink'}
            plotHeight={112}
            drawn
            instant={instant}
            latest={view.chartLatest !== null}
          />
        ) : failed ? (
          <View
            role="status"
            style={{ height: CHART_HEIGHT, justifyContent: 'center', alignItems: 'center', gap: 4 }}
          >
            <Text style={[clientsText(13, 400), { color: c.ink2 }]}>
              {CLIENTS_CARD_WEIGH_INS_FAILED}
            </Text>
            <GdPressable
              role="button"
              onPress={retry}
              hitSlopY={12}
              contentStyle={{ borderRadius: 8 }}
            >
              <Text style={[clientsText(13, 500), { color: c.ink }]}>{CLIENTS_WORDS.retry}</Text>
            </GdPressable>
          </View>
        ) : (
          <GdSkeletonBlock width="100%" height={CHART_HEIGHT} />
        )}
      </View>
      <ClientsCardDetails details={view.details} c={c} />
    </View>
  );
};
