'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { checkInDate } from '../check-in-context';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInEntered } from './check-in-entered';
import { CheckInMessage } from './check-in-message';
import { CheckInPlate } from './check-in-plate';
import { CheckInState } from './check-in-state';

const TONE = { ink2: 'var(--gd-ink2)', over: 'var(--gd-over)', flag: 'var(--gd-flag)' } as const;

/**
 * The finished check-in in the form pane's place (design 5.13 to 5.19): the state in words, the plate, what
 * happens next, a message for the client, and what was entered.
 */
export const CheckInFinished = ({ m }: { m: CheckInModel }) => {
  const view = m.view;
  const skipped = m.row?.status === 'SKIPPED' || view === null;
  const message = m.verdict?.narrative?.clientSummary;
  const type = m.verdict?.type;
  const notice =
    type === 'REFER_REVIEW'
      ? ` ${m.first} is on Today as a red flag, and a notice is in the Inbox.`
      : type === 'ADJUST_TARGETS' || type === 'ADHERENCE_FOCUS'
        ? ` ${m.first} is marked off track, and a notice is in the Inbox.`
        : '';
  return (
    <View className="x">
      <View className="strip">
        {skipped ? (
          <CheckInState icon={null} words="Skipped" color={TONE.ink2} />
        ) : (
          <CheckInState
            icon={view.state.icon}
            words={view.state.label}
            color={TONE[view.state.tone]}
            pop
          />
        )}
      </View>
      <CheckInPlate m={m} />
      {!skipped && m.around.latest && m.around.nextDue !== null ? (
        <Text className="after">
          <Text className="ic">
            <GdIcon name="clock" use="kind" color="currentColor" />
          </Text>
          <Text>
            Next check-in <b>{checkInDate(m.around.nextDue)}</b>.{notice}
          </Text>
        </Text>
      ) : null}
      {!skipped && m.around.latest && view.message && message !== undefined ? (
        <CheckInMessage m={m} text={message} />
      ) : null}
      {skipped ? null : <CheckInEntered m={m} />}
    </View>
  );
};
