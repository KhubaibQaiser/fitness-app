'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import type { CheckInModel } from '../use-check-in-screen';

/** The notes' limit: the column's (`recordVitalsBody.notes`), counted from 1,800 (design 5.8). */
const MAX = 2000;
const COUNT_FROM = 1800;
const count = new Intl.NumberFormat('en-PK');

/** The Notes well (design 5.8, shared 9.46): the multi-line well, no asterisk, a count near the limit. */
export const CheckInNotesWell = ({ m }: { m: CheckInModel }) => {
  const id = useId();
  const countId = useId();
  const n = m.form.values.notes.length;
  return (
    <GdWellSection icon="note" title="Notes">
      <View className="ta sk f">
        <label htmlFor={id} className="lb">
          Notes for this week
        </label>
        <textarea
          id={id}
          value={m.form.values.notes}
          onChange={(e) => m.form.edit('notes', e.target.value)}
          placeholder="Sleep, stress, travel, injuries…"
          maxLength={MAX}
          aria-describedby={n >= COUNT_FROM ? countId : undefined}
        />
      </View>
      {n >= COUNT_FROM ? (
        <Text id={countId} className="hlp">
          {count.format(n)} of {count.format(MAX)} characters
        </Text>
      ) : null}
    </GdWellSection>
  );
};
