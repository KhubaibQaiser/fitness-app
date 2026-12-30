'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import type { CheckInModel } from '../use-check-in-screen';
import { CheckInAdherenceWell } from './check-in-adherence-well';
import { CheckInMoreWell } from './check-in-more-well';
import { CheckInNotesWell } from './check-in-notes-well';
import { CheckInWeightWell } from './check-in-weight-well';

/**
 * What the form pane holds (design 5.5 to 5.12): on Edit inputs the note well first, then Weight, Adherence,
 * Notes and "More, if you measured", and a failed save's alert well at the end. While the save waits the form
 * takes no input (`inert`).
 */
export const CheckInFormBody = ({ m }: { m: CheckInModel }) => {
  const failure = m.form.failure;
  return (
    <View className="x" {...(m.form.phase === 'idle' ? {} : { inert: true })}>
      {m.mode === 'edit' ? (
        <View className="note">
          <Text className="ic">
            <GdIcon name="alert" use="kind" color="currentColor" />
          </Text>
          <Text>
            Re-running replaces this verdict. The plan isn&apos;t changed unless you apply again.
          </Text>
        </View>
      ) : null}
      <CheckInWeightWell m={m} />
      <CheckInAdherenceWell m={m} />
      <CheckInNotesWell m={m} />
      <CheckInMoreWell m={m} />
      {/* The failure's slot is always there, as the approved file's is: an empty row under the last well. */}
      <View>
        {failure === null ? null : (
          <View id="check-in-alert" className="alert msg-in">
            <Text className="ic">
              <GdIcon name="warn" use="kind" color="currentColor" />
            </Text>
            <Text>
              <Text className="t">{failure.title}</Text>
              <Text className="s">{failure.sentence}</Text>
              {failure.open === undefined ? null : (
                <button
                  type="button"
                  className="tb"
                  onClick={() => m.openSaved(failure.open ?? '')}
                >
                  Open the check-in
                </button>
              )}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};
