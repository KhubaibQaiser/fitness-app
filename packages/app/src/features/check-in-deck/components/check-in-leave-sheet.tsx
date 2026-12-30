'use client';

import { View } from 'tamagui';
import { GdButton } from '../../../glass-deck/gd-button/gd-button';
import { GdSheet } from '../../../glass-deck/gd-sheet/gd-sheet';
import type { CheckInModel } from '../use-check-in-screen';

const BOX = { height: 52, radius: 16, type: { size: 15, line: 24 } };

/**
 * Leaving with unsaved input (design 5.22): the shared sheet asks first. "Keep editing" takes focus; Discard is
 * quiet glass, not the solid primary (the owner's pick on open point 15, 2026-12-10).
 */
export const CheckInLeaveSheet = ({ m }: { m: CheckInModel }) => {
  const edit = m.mode === 'edit';
  return (
    <GdSheet
      open={m.sheet !== null}
      onClose={m.keepEditing}
      title={edit ? 'Discard your changes?' : 'Discard this check-in?'}
      hint={
        edit
          ? 'The saved check-in and its verdict stay as they are.'
          : 'The weight, adherence and notes you entered have not been saved.'
      }
      initialFocus={m.keepRef}
    >
      <View className="row2">
        <View ref={m.keepBox as never}>
          <GdButton kind="cancel" box={BOX} todayRow label="Keep editing" onPress={m.keepEditing} />
        </View>
        <View>
          <GdButton
            kind="quiet"
            box={BOX}
            label={edit ? 'Discard changes' : 'Discard check-in'}
            onPress={m.discard}
          />
        </View>
      </View>
    </GdSheet>
  );
};
