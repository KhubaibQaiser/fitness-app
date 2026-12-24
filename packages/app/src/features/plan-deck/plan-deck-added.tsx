'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';

export const PlanDeckAdded = ({
  letter,
  busy,
  error,
  unsure,
  onUndo,
}: {
  letter: string;
  busy: boolean;
  error: string;
  unsure: boolean;
  onUndo: () => void;
}) => (
  <View className="undo5">
    <GdIcon name="check" use="wellHeading" color="currentColor" />
    <span>{`Option ${letter} added by the planner.`}</span>
    {unsure ? null : (
      <button type="button" className="lnk" aria-busy={busy} onClick={onUndo}>
        {busy ? 'Undoing…' : 'Undo'}
      </button>
    )}
    {error === '' ? null : (
      <span className="nf" role="alert">
        {error}
      </span>
    )}
  </View>
);
