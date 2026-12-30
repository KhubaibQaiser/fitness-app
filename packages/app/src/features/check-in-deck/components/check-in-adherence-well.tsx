'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon, GdRoll } from '@gymos/ui';
import { gdWebStyle } from '../../../glass-deck/gd-web-style';
import { GdWellSection } from '../../../glass-deck/gd-well-section/gd-well-section';
import { ADHERENCE_WORDS } from '../../../lib/format/adherence';
import { adherenceWord } from '../check-in-context';
import type { CheckInModel } from '../use-check-in-screen';
import { useCheckInStops } from '../use-check-in-stops';

const STOPS = [1, 2, 3, 4, 5] as const;

/**
 * The Adherence well (design 5.7, shared 9.45): the value line, five stops in words on the rail, last week's
 * tick, the ends and the helper. Nothing is chosen at first; a `radiogroup` with one stop in the tab order.
 */
export const CheckInAdherenceWell = ({ m }: { m: CheckInModel }) => {
  const headingId = useId();
  const lineId = useId();
  const f = m.form;
  const value = f.values.adherence;
  const stops = useCheckInStops(f, value);
  const last = m.around.before?.adherenceRating;
  const lastWord = adherenceWord(last);
  const error = f.adherenceError;
  return (
    <GdWellSection
      icon="target"
      title="Adherence"
      required
      className={error === undefined ? undefined : 'bad'}
    >
      <Text className={value === null ? 'vl q sk' : 'vl sk'}>
        {value === null ? (
          `How closely did ${m.first} follow the plan this week?`
        ) : (
          <GdRoll value={ADHERENCE_WORDS[value]} ready={!m.reduced} />
        )}
      </Text>
      <View
        role="radiogroup"
        aria-labelledby={headingId}
        aria-required
        aria-describedby={lineId}
        aria-invalid={error !== undefined || undefined}
        className={value === null ? 'adh unset sk' : 'adh sk'}
        style={gdWebStyle({
          '--v': value === null ? 0 : (value - 1) / 4,
          '--w': lastWord === null || last == null ? 0 : (last - 1) / 4,
        })}
      >
        <View className="rail">
          <View className="fill" />
        </View>
        {lastWord === null ? null : <View className="was" aria-hidden />}
        <View className="knob" aria-hidden />
        <View className="stops">
          {STOPS.map((stop) => (
            <button
              key={stop}
              type="button"
              role="radio"
              aria-checked={value === stop}
              aria-label={ADHERENCE_WORDS[stop]}
              tabIndex={stop === (value ?? 1) ? 0 : -1}
              ref={stops.ref(stop)}
              onClick={() => f.edit('adherence', stop)}
              onKeyDown={stops.onKeyDown(stop)}
            />
          ))}
        </View>
      </View>
      <View className="ends sk">
        <Text>{ADHERENCE_WORDS[1]}</Text>
        <Text>{ADHERENCE_WORDS[5]}</Text>
      </View>
      {error !== undefined ? (
        <Text id={lineId} className="hlp c msg-in" style={gdWebStyle({ '--c': 'var(--gd-flag)' })}>
          <Text className="ic">
            <GdIcon name="warn" use="kind" color="currentColor" />
          </Text>
          {error}
        </Text>
      ) : (
        <Text id={lineId} className="hlp sk">
          {lastWord === null ? (
            'How closely the client followed the plan this week.'
          ) : (
            <>
              Last week: <b>{lastWord}</b>.
            </>
          )}
        </Text>
      )}
      <Text id={headingId} className="sr" aria-hidden>
        Adherence
      </Text>
    </GdWellSection>
  );
};
