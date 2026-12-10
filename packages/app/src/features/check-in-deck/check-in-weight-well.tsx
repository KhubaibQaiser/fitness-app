'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon, GdRoll } from '@gymos/ui';
import { GdField } from '../../glass-deck/gd-field';
import { GdWellSection } from '../../glass-deck/gd-well-section';
import { checkInDate } from './check-in-context';
import { checkInWeightLine } from './check-in-fields';
import type { CheckInModel } from './use-check-in-screen';

const SPOKEN = { kg: ', in kilograms', lb: ', in pounds' } as const;

/**
 * The Weight well (design 5.6): the field well with its unit in the label row, and one helper line under it
 * that changes with the value (the last weight, the change since, the unusual-weight warning, or the error),
 * so nothing else moves. The line is the field's description (shared 9.37's group line).
 */
export const CheckInWeightWell = ({ m }: { m: CheckInModel }) => {
  const lineId = useId();
  const f = m.form;
  const before = m.around.before;
  const ref =
    before?.weightKg != null
      ? { kg: before.weightKg, date: before.scheduledFor, start: false }
      : m.goal !== null
        ? { kg: m.goal.startWeightKg, date: m.goal.startDate, start: true }
        : null;
  const line = checkInWeightLine(f.values.weight, ref, m.units);
  const since =
    ref === null
      ? ''
      : ref.start
        ? ` since the start, ${checkInDate(ref.date)}`
        : ` since ${checkInDate(ref.date)}`;
  const error = f.errors.weight;
  const edit = m.mode === 'edit';
  return (
    <GdWellSection icon="scale" title="Weight" className={error === undefined ? undefined : 'bad'}>
      <View className="f sk">
        <GdField
          id="check-in-weight"
          label={edit ? 'Weight' : "Today's weight"}
          required
          value={f.values.weight}
          onChangeText={(t) => f.edit('weight', t)}
          placeholder={m.units.weight === 'kg' ? 'e.g. 84.2' : 'e.g. 185.6'}
          unit={{ shown: m.units.weight, spoken: SPOKEN[m.units.weight] }}
          group={{ invalid: error !== undefined, lineId }}
          inputRef={f.target('weight')}
          input={{
            inputMode: 'decimal',
            autoComplete: 'off',
            returnKeyType: 'next',
            onSubmitEditing: m.enterFrom('weight'),
          }}
        />
      </View>
      {error !== undefined ? (
        <Text id={lineId} className="hlp c msg-in" style={{ ['--c' as string]: 'var(--gd-flag)' }}>
          <Text className="ic">
            <GdIcon name="warn" use="kind" color="currentColor" />
          </Text>
          {error}
        </Text>
      ) : line.kind === 'odd' ? (
        <Text id={lineId} className="hlp c msg-in" style={{ ['--c' as string]: 'var(--gd-over)' }}>
          <Text className="ic">
            <GdIcon name="alert" use="kind" color="currentColor" />
          </Text>
          <Text>
            <b>{line.figure}</b>
            {since}. Check the number.
          </Text>
        </Text>
      ) : (
        <Text id={lineId} className="hlp sk">
          {line.kind === 'last' && ref !== null ? (
            <>
              {ref.start ? 'Started at ' : 'Last: '}
              <b>{line.figure}</b> on {checkInDate(ref.date)}.
            </>
          ) : null}
          {line.kind === 'change' ? (
            <>
              <b>
                <GdRoll value={line.figure} ready={!m.reduced} />
              </b>
              {since}
            </>
          ) : null}
          {line.kind === 'same' ? (
            <>
              <b>No change</b>
              {since}
            </>
          ) : null}
        </Text>
      )}
    </GdWellSection>
  );
};
