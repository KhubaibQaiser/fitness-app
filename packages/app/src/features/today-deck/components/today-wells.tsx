'use client';

import { Text, View } from 'react-native';
import { GlassDeckRecipe, type GdBreakpoint } from '@gymos/ui';
import type { DeckClient } from '../today-deck-data';
import { useTodayWells, type WellDrops } from '../use-today-wells';
import { TodayNote } from './today-note/today-note';
import { TodayNotesLine } from './today-notes-line/today-notes-line';
import { TodayWeighInRow } from './today-weigh-in-row/today-weigh-in-row';
import { TodayWellHeading } from './today-well-heading';

export type TodayWellsProps = {
  client: DeckClient;
  bp: GdBreakpoint;
  /** The card's back (phone): 30 px rows, 12 16 padding, the notes well takes the free height. */
  back: boolean;
  /** Parts the card's height drops on the back (design.md 3.7). */
  drops?: WellDrops;
};

const BACK_EDGE = 12;
const BACK_CLIP = {
  flex: 1,
  overflow: 'hidden',
  marginHorizontal: -BACK_EDGE,
  marginBottom: -BACK_EDGE,
  paddingHorizontal: BACK_EDGE,
  paddingBottom: BACK_EDGE,
} as const;

/**
 * The three recessed wells (design.md 3.7): earlier weigh-ins, earlier notes, the plan. One design, two
 * places: the card's back on a phone, the right pane on desktop. Only what the front does not say.
 */
export const TodayWells = ({ client, bp, back, drops }: TodayWellsProps) => {
  const w = useTodayWells(client, bp, back, drops);
  const { c } = w;
  return (
    <View style={[{ gap: 8, minHeight: 0 }, back ? BACK_CLIP : null]}>
      <GlassDeckRecipe recipe="well" style={w.pad}>
        <TodayWellHeading icon="scale" label="Earlier weigh-ins" color={c.ink2} text={w.small} />
        {w.rowsEmpty ? (
          <Text style={[w.text, { color: c.ink2, paddingVertical: 6 }]}>
            No earlier weigh-ins yet.
          </Text>
        ) : (
          w.rows.map((r, i) => (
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
          ))
        )}
      </GlassDeckRecipe>
      {w.showNotes ? (
        <GlassDeckRecipe
          recipe="well"
          style={{ ...w.pad, ...(back ? { flexGrow: 1, flexShrink: 0 } : {}) }}
        >
          <TodayWellHeading icon="note" label="Earlier notes" color={c.ink2} text={w.small} />
          {w.notesEmpty ? (
            <Text style={[w.text, { color: c.ink2, paddingVertical: 6 }]}>
              No earlier notes yet.
            </Text>
          ) : (
            <View style={{ gap: 8, paddingTop: 4 }}>
              <TodayNotesLine color={c.rule} />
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
                  <View style={{ marginTop: 2 }}>
                    <TodayNote body={n.body} textStyle={{ ...w.text, color: c.ink }} />
                  </View>
                </View>
              ))}
            </View>
          )}
        </GlassDeckRecipe>
      ) : null}
      {w.showPlan ? (
        <GlassDeckRecipe recipe="well" style={w.pad}>
          <TodayWellHeading icon="doc" label="Plan" color={c.ink2} text={w.small} />
          {w.plan === null ? (
            <Text style={[w.text, { color: c.ink2, paddingVertical: 6 }]}>No plan yet.</Text>
          ) : (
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
          )}
        </GlassDeckRecipe>
      ) : null}
    </View>
  );
};
