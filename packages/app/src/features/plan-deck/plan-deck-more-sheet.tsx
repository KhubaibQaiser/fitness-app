'use client';

import { View } from 'tamagui';
import { GdIcon } from '@gymos/ui';
import { GdSheet } from '../../glass-deck/gd-sheet';

/**
 * More actions in part 2 (v5 17.4): "Edit in the classic editor" (owner, O404), so the web keeps editing and
 * publishing until part 5 builds them here, and on a live plan "Download as PDF" with its busy state and the line a
 * failed download leaves under it. The shared sheet (shared 9.6); the real menu (design 5.7) comes with the editing.
 */
export const PlanDeckMoreSheet = ({
  open,
  onClose,
  onClassic,
  pdf,
}: {
  open: boolean;
  onClose: () => void;
  onClassic: () => void;
  /** A live plan's PDF; null on a draft (O416, open point 37). */
  pdf: { busy: boolean; error: string | null; onPress: () => void } | null;
}) => (
  <GdSheet open={open} onClose={onClose} title="More actions">
    <View className="gd-pls">
      <View className="sh-b">
        <button type="button" className="mi" onClick={onClassic}>
          <GdIcon name="edit" color="currentColor" />
          <span>Edit in the classic editor</span>
        </button>
        {pdf === null ? null : (
          <>
            <button type="button" className="mi" aria-busy={pdf.busy} onClick={pdf.onPress}>
              <GdIcon name="dl" color="currentColor" />
              <span>
                Download as PDF<small>The version the client follows</small>
              </span>
            </button>
            {pdf.error === null ? null : (
              <p className="pl-e" role="alert">
                {pdf.error}
              </p>
            )}
          </>
        )}
      </View>
    </View>
  </GdSheet>
);
