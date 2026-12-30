'use client';

import { View, type TextStyle } from 'react-native';
import { GD_DOCK_BADGE, gdFontFace } from '@gymos/ui';
import { GdSegmentCount } from '../gd-segmented/components/gd-segment-count/gd-segment-count';
import { useGdDockBadge } from './use-gd-dock-badge';

const B = GD_DOCK_BADGE;

/**
 * The Inbox count (9.3): the token badge's lens holding a number that rolls. `onIcon` (the phone dock): 13
 * from the icon's left and 6 above its top; else it sits at the end of its row (the sidebar, 9.33). `badge`
 * null is no badge: it stays in place at opacity 0 so it can arrive and leave. Hidden from assistive
 * technology: the item's name says the count.
 */
export const GdDockBadge = ({ badge, onIcon }: { badge: string | null; onIcon: boolean }) => {
  const { ref, shown, style, c } = useGdDockBadge(badge);
  return (
    <View
      ref={ref}
      aria-hidden
      pointerEvents="none"
      style={[
        {
          minWidth: B.minWidth,
          height: B.height,
          paddingHorizontal: B.padX,
          borderRadius: B.radius,
          backgroundColor: c.lens,
          alignItems: 'center',
        },
        onIcon
          ? { position: 'absolute', start: B.onIcon.start, top: B.onIcon.top }
          : { marginStart: 'auto' },
        style,
      ]}
    >
      {shown === null ? null : (
        // Mounted with the first count: a roll starts only when a count replaces another.
        <GdSegmentCount
          count={shown}
          rolls
          style={
            {
              ...gdFontFace('ui', B.weight),
              fontSize: B.fontSize,
              lineHeight: B.lineHeight,
              color: c.onLens,
            } as unknown as TextStyle
          }
        />
      )}
    </View>
  );
};
