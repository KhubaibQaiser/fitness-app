'use client';

import { Text, View } from 'tamagui';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { formatBodyWeight, formatWeightChange } from '../../../lib/format/units';
import { adherenceWord, checkInDate } from '../check-in-context';
import { checkInEnteredRows } from '../check-in-entered-rows';
import type { CheckInModel } from '../use-check-in-screen';

/**
 * What was entered (design 5.19): the answers as key-value rows, with "Edit inputs" in the heading row. The
 * optional readings show only right after the save (the API returns only the weight later, rule 3).
 */
export const CheckInEntered = ({ m }: { m: CheckInModel }) => {
  const row = m.row;
  if (row === undefined) return null;
  const before = m.around.before;
  const change =
    row.weightKg != null && before?.weightKg != null
      ? formatWeightChange(row.weightKg - before.weightKg, m.units.weight)
      : null;
  const since = before === null ? '' : ` since ${checkInDate(before.scheduledFor)}`;
  return (
    <GdWellSection
      icon="doc"
      title="What was entered"
      action={
        row.status === 'COMPLETED' ? (
          <button type="button" className="tb" disabled={m.applying} onClick={m.startEdit}>
            Edit inputs
          </button>
        ) : undefined
      }
    >
      <View render="ul" className="kv dl">
        {row.weightKg == null ? null : (
          <View render="li">
            <Text className="k">Weight</Text>
            <Text className="v">
              {formatBodyWeight(row.weightKg, m.units.weight)}
              {change === null ? null : (
                <small>{change.startsWith('0') ? `No change${since}` : `${change}${since}`}</small>
              )}
            </Text>
          </View>
        )}
        <View render="li">
          <Text className="k">Adherence</Text>
          <Text className="v">{adherenceWord(row.adherenceRating) ?? '—'}</Text>
        </View>
        {checkInEnteredRows(m.sent, m.units).map((r) => (
          <View render="li" key={r.k}>
            <Text className="k">{r.k}</Text>
            <Text className="v">{r.v}</Text>
          </View>
        ))}
        <View render="li" className="nt">
          <Text className="k">Notes</Text>
          <Text className="v">{row.coachNotes ?? 'No notes'}</Text>
        </View>
      </View>
    </GdWellSection>
  );
};
