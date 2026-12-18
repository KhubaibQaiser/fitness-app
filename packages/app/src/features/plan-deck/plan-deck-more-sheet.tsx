'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdSheet } from '../../glass-deck/gd-sheet';

/**
 * More actions in part 2: one row, "Edit in the classic editor" (owner, O404), so the web keeps editing and
 * publishing until part 5 builds them here. The shared sheet (shared 9.6); the real menu (design 5.7) comes with
 * the editing.
 */
export const PlanDeckMoreSheet = ({
  open,
  onClose,
  onClassic,
}: {
  open: boolean;
  onClose: () => void;
  onClassic: () => void;
}) => (
  <GdSheet open={open} onClose={onClose} title="More actions">
    <View className="gd-pls">
      <View className="sh-b">
        <button type="button" className="mi" onClick={onClassic}>
          <GdIcon name="edit" color="currentColor" />
          <span>Edit in the classic editor</span>
        </button>
      </View>
    </View>
  </GdSheet>
);
