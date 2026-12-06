'use client';

import { Text, View } from 'react-native';
import { GlassDeckRecipe, type GdBreakpoint } from '@gymos/ui';
import type { DeckClient } from './today-deck-data';
import { webStyle } from './today-motion-style';
import { TodayWeighInRow } from './today-weigh-in-row';
import { TodayWellHeading } from './today-well-heading';
import { useTodayWells, type WellDrops } from './use-today-wells';

export type TodayWellsProps = {
  client: DeckClient;
  bp: GdBreakpoint;
  /** The card's back (phone): 30 px rows, 12 16 padding, the notes well takes the free height. */
  back: boolean;
  /** Parts the card's height drops on the back (design.md 3.7). */
  drops?: WellDrops;
};

/**
 * The three recessed wells (design.md 3.7): earlier weigh-ins, earlier notes, the plan. One design, two
 * places: the card's back on a phone, the right pane on desktop. Only what the front does not say.
 */
export const TodayWells = ({ client, bp, back, drops }: TodayWellsProps) => {
  const w = useTodayWells(client, bp, back, drops);
  const { c } = w;
  return (
    <View style={{ gap: 8, flex: back ? 1 : undefined, minHeight: 0 }}>
      {w.rows.length > 0 ? (
        <GlassDeckRecipe recipe="well" style={w.pad}>
          <TodayWellHeading icon="scale" label="Earlier weigh-ins" color={c.ink2} text={w.small} />
          {w.rows.map((r, i) => (
            <TodayWeighInRow
              key={`${r.date}-${i}`}
              row={r}
              first={i === 0}
              back={back}
              text={w.text}
              ink={c.ink}
              ink2={c.ink2}
              rule={c.rule}
            />
          ))}
        </GlassDeckRecipe>
      ) : null}
      {w.notes.length > 0 ? (
        <GlassDeckRecipe
          recipe="well"
          style={{ ...w.pad, ...(back ? { flexGrow: 1, flexShrink: 0 } : {}) }}
        >
          <TodayWellHeading icon="note" label="Earlier notes" color={c.ink2} text={w.small} />
          <View style={{ gap: 8, paddingTop: 4 }}>
            <View
              style={[
                { position: 'absolute', start: 3, top: 12, bottom: 0, width: 1 },
                webStyle({ backgroundImage: `linear-gradient(${c.rule} 70%, transparent)` }),
              ]}
            />
            {w.notes.map((n, i) => (
              <View key={`${n.date}-${i}`} style={{ paddingStart: 20 }}>
                <View
                  style={{
                    position: 'absolute',
                    start: 0,
                    top: 5,
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: c.ink2,
                  }}
                />
                <Text style={[w.small, { color: c.ink2 }]}>{n.date}</Text>
                <Text style={[w.text, { color: c.ink, marginTop: 2 }]}>{n.body}</Text>
              </View>
            ))}
          </View>
        </GlassDeckRecipe>
      ) : null}
      {w.plan !== null ? (
        <GlassDeckRecipe recipe="well" style={w.pad}>
          <TodayWellHeading icon="doc" label="Plan" color={c.ink2} text={w.small} />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              minHeight: 24,
            }}
          >
            <Text style={[w.text, { color: c.ink, flexShrink: 1 }]}>{w.plan.line}</Text>
            <GlassDeckRecipe recipe="chip" style={{ gap: 6, alignItems: 'center' }}>
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  ...(w.plan.live
                    ? { backgroundColor: c.ink }
                    : { borderWidth: 1.5, borderColor: c.ink }),
                }}
              />
              <Text style={[w.small, { color: c.ink }]}>{w.plan.live ? 'Live' : 'Not live'}</Text>
            </GlassDeckRecipe>
          </View>
        </GlassDeckRecipe>
      ) : null}
    </View>
  );
};
