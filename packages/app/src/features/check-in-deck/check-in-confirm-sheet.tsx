'use client';

import { Text, View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdButton } from '../../glass-deck/gd-button';
import { GdSheet } from '../../glass-deck/gd-sheet';
import type { CheckInModel } from './use-check-in-screen';

const BOX = { height: 52, radius: 16, type: { size: 15, line: 24 } };

export const CheckInConfirmSheet = ({ m }: { m: CheckInModel }) => {
  if (m.confirmWords === null) return null;
  const { title, lead, tail, note } = m.confirmWords;
  return (
    <GdSheet
      open={m.isConfirming}
      isQuestion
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
    >
      {note === null ? null : (
        <View className="note ask">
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
            box={BOX}
            label={m.mode === 'edit' ? 'Save and re-run' : 'Get verdict'}
            onPress={m.confirm}
          />
        </View>
      </View>
    </GdSheet>
  );
};
