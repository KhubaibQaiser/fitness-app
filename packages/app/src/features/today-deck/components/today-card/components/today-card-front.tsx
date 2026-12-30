'use client';

import { memo } from 'react';
import { Text, View } from 'react-native';
import { GdIcon, GdWeighInChart, type GdBreakpoint, type GlassDeckColors } from '@gymos/ui';
import { gdText } from '../../../../../glass-deck/gd-text';
import { CHART_UNITS } from '../../../../../lib/format/units';
import { KIND_COPY } from '../../../today-deck-copy';
import type { DeckClient } from '../../../today-deck-data';
import type { shortCard } from '../../../today-deck-layout';
import { tr, webStyle } from '../../../today-motion-style';
import { TodayNote } from '../../today-note/today-note';

export type TodayCardFrontProps = {
  client: DeckClient;
  bp: GdBreakpoint;
  c: GlassDeckColors;
  /** The top card: the kind and body show; a card behind shows its peek strip. */
  front: boolean;
  short: ReturnType<typeof shortCard>;
  /** The chart draws in when the card becomes the top card (5.4). */
  drawn: boolean;
  reduced: boolean;
};

const ONE_LINE = webStyle({ whiteSpace: 'nowrap' });

/**
 * The card's front (design.md 3.6): the strip says the kind, the figure how much, the caption since when,
 * the sentence what is missing. Each fact once. Memoised: a skip, drag or turn re-renders a front only when
 * its own props change (it becomes or stops being the top card). The card draws the turn button over the
 * strip (`TodayTurnSeat`), so no new element is passed in on every render.
 */
export const TodayCardFront = memo(function TodayCardFront({
  client,
  bp,
  c,
  front,
  short,
  drawn,
  reduced,
}: TodayCardFrontProps) {
  const k = KIND_COPY[client.kind];
  const kindColor = c[k.color];
  // The short-card roles exist at the phone width only; a short desktop card takes them as they are.
  const nameRole = short.noNote ? gdText('cardNameShort', 'phone') : gdText('cardName', bp);
  const figRole = short.noNote ? gdText('cardFigureShort', 'phone') : gdText('cardFigure', bp);
  const fade = tr('fade', reduced);
  return (
    <>
      <View style={{ height: 36, flexShrink: 0 }}>
        <View
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              start: 0,
              end: 0,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              opacity: front ? 1 : 0,
            },
            fade,
          ]}
        >
          <GdIcon name={k.icon} use="kind" color={kindColor} />
          <Text style={[gdText('kindLabel', bp), { color: kindColor }, ONE_LINE]}>{k.strip}</Text>
        </View>
        <View
          style={[
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              start: 0,
              end: 0,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              opacity: front ? 0 : 1,
            },
            fade,
          ]}
        >
          <Text
            numberOfLines={1}
            style={[gdText('kindLabel', bp), { color: c.ink, flexShrink: 1 }]}
          >
            {client.name}
          </Text>
          <Text style={[gdText('caption', bp), { color: c.ink2, flexShrink: 0 }, ONE_LINE]}>
            {client.peek}
          </Text>
        </View>
      </View>
      <View style={[{ flex: 1, minHeight: 0, opacity: front ? 1 : 0 }, fade]}>
        <Text numberOfLines={2} style={[nameRole, { color: c.ink, marginTop: 8 }]}>
          {client.name}
        </Text>
        {short.noReason ? null : (
          <Text
            style={[
              gdText('body', bp),
              { color: c.ink2, marginTop: 8 },
              webStyle({ maxWidth: '36ch', textWrap: 'pretty' }),
            ]}
          >
            {client.reason}
          </Text>
        )}
        {client.figure === null ? null : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              gap: 8,
              marginTop: short.noNote ? 8 : 16,
            }}
          >
            <Text style={[figRole, { color: c.ink }]}>{client.figure.num}</Text>
            <Text style={[gdText('cardUnit', bp), { color: c.ink }]}>{client.figure.unit}</Text>
            {client.figure.caption === '' ? null : (
              <Text style={[gdText('caption', bp), { color: c.ink2 }]}>
                {client.figure.caption}
              </Text>
            )}
          </View>
        )}
        <View style={{ flex: 1, minHeight: 48, marginTop: 16 }}>
          <GdWeighInChart
            weighIns={client.weights}
            units={CHART_UNITS[client.unit]}
            kind={k.dot}
            drawn={drawn}
          />
        </View>
        {short.noNote || client.lastNote === null ? null : (
          <View style={{ marginTop: 12 }}>
            <Text style={[gdText('caption', bp), { color: c.ink2 }]}>
              {`Last note, ${client.lastNote.date}.`}
            </Text>
            <TodayNote
              preview
              body={client.lastNote.body}
              textStyle={{ ...gdText('caption', bp), color: c.ink }}
            />
          </View>
        )}
      </View>
    </>
  );
});
