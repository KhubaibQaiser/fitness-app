'use client';

import { Text, View } from 'tamagui';
import { GlassDeckSurface } from '@gymos/platform';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../../../glass-deck/gd-pressable/gd-pressable';
import { daysAgo } from '../../../lib/format/dates';
import { checkInDate, dueWords } from '../check-in-context';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInState as State } from './check-in-state';

/**
 * The who line (design 5.2): the client's name (in the back pill on desktop), then the state in words: when it
 * is due on the form, when it was done on the finished check-in.
 */
export const CheckInWho = ({ m }: { m: CheckInModel }) => {
  const row = m.mode === 'done' || m.mode === 'edit' ? m.row : undefined;
  const due = m.mode === 'form' ? m.around.due : null;
  const late = due === null ? null : dueWords(due.scheduledFor);
  // The calendar day of the stamp: the API's instant comes as ISO or as Postgres text, both start with it.
  const today = row?.completedAt != null && daysAgo(row.completedAt.slice(0, 10)) === 0;
  return (
    <View className="who">
      <View className={m.saving ? 'bk2 off' : 'bk2'}>
        <GdPressable
          role="button"
          aria-label={`Back to ${m.name}`}
          disabled={m.saving}
          onPress={m.leaveDone}
          style={{ borderRadius: 22 }}
        >
          <GlassDeckSurface
            depth="far"
            tint="g1"
            radius={22}
            style={{
              height: 44,
              paddingStart: 10,
              paddingEnd: 16,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <GdIcon name="leftArrow" color="currentColor" />
            <Text className="bkn">{m.name}</Text>
          </GlassDeckSurface>
        </GdPressable>
      </View>
      {m.mode === 'loading' ? <Text className="sk skn" /> : <Text className="nm">{m.name}</Text>}
      {late !== null && due !== null ? (
        <State
          icon="clock"
          words={late.words}
          color={late.late ? 'var(--gd-over)' : 'var(--gd-ink2)'}
        />
      ) : null}
      {row !== undefined ? <Text>{checkInDate(row.scheduledFor)}</Text> : null}
      {row?.status === 'SKIPPED' ? (
        <State icon={null} words="Skipped" color="var(--gd-ink2)" />
      ) : null}
      {row?.status === 'COMPLETED' ? (
        <State
          icon="check"
          words={today ? 'Completed today' : 'Completed'}
          color="var(--gd-ink2)"
        />
      ) : null}
    </View>
  );
};
