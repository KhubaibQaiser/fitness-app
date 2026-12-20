import Animated from 'react-native-reanimated';
import { GD_DOCK_BADGE, gdFontFace } from '@gymos/ui';
import { GdSegmentCount } from './gd-segment-count';
import { useGdDockBadge } from './use-gd-dock-badge.native';

const B = GD_DOCK_BADGE;

/**
 * The Inbox count (9.3): the token badge's lens holding a number that rolls. `onIcon` (the phone dock): 13
 * from the icon's left and 6 above its top; else it sits at the end of its row (the sidebar, 9.33). `badge`
 * null is no badge: it stays in place at opacity 0 so it can arrive and leave. Hidden from assistive
 * technology: the item's name says the count. Native: the motion is Reanimated's
 * (`use-gd-dock-badge.native.ts`). Web: `gd-dock-badge.tsx`.
 */
export const GdDockBadge = ({ badge, onIcon }: { badge: string | null; onIcon: boolean }) => {
  const { shown, style, c } = useGdDockBadge(badge);
  return (
    <Animated.View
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
          style={{
            fontFamily: gdFontFace('ui', B.weight).fontFamily,
            fontSize: B.fontSize,
            lineHeight: B.lineHeight,
            color: c.onLens,
          }}
        />
      )}
    </Animated.View>
  );
};
