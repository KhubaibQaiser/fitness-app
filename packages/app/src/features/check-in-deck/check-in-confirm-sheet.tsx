'use client';

import { useId } from 'react';
import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdSheet } from '../../glass-deck/gd-sheet';
import { useGdSheetPause } from '../../glass-deck/use-gd-sheet-pause';
import type { CheckInModel } from './use-check-in-screen';

const BOX = { height: 52, radius: 16, type: { size: 15, line: 24 } };

export const CheckInConfirmSheet = ({ m }: { m: CheckInModel }) => {
  const noteId = useId();
  const isPaused = useGdSheetPause(m.isConfirming);
  if (m.confirmWords === null) return null;
  const { title, lead, tail, note, primary } = m.confirmWords;
  return (
    <GdSheet
      open={m.isConfirming}
      isQuestion
      noteId={note === null ? undefined : noteId}
      onClose={m.closeConfirm}
      title={title}
      hint={
        <span className="ask">
          {lead === null ? null : (
            <>
              {lead.before}
              <b>{lead.bold}</b>
              {lead.after}{' '}
            </>
          )}
          {tail}
        </span>
      }
      initialFocus={note === null ? m.confirmRef : m.checkAgainRef}
      returnFocus={m.againRef}
    >
      {note === null ? null : (
        <View id={noteId} className="note ask">
          <Text className="ic">
            <GdIcon name="alert" use="kind" color="currentColor" />
          </Text>
          <Text>
            <b>{note.bold}</b>
            {note.after}
          </Text>
        </View>
      )}
      <View className="row2 ask">
        <View ref={m.checkAgainBox as never}>
          <GdButton
            kind="cancel"
            box={{ ...BOX, padX: 16 }}
            todayRow
            label="Check again"
            onPress={m.checkAgain}
          />
        </View>
        <View ref={m.confirmBox as never}>
          <GdButton
            kind="primary"
            bare
            box={{ ...BOX, padX: 12 }}
            label={primary}
            onPress={() => {
              if (!isPaused()) m.confirm();
            }}
          />
        </View>
      </View>
    </GdSheet>
  );
};
