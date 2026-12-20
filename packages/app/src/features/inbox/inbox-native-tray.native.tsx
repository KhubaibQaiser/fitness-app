import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_LIST, GdFarPlate, type GlassLook } from '@gymos/ui';
import { useInboxNativeTray } from './use-inbox-native-tray.native';

/**
 * The tray (design.md 5.4, shared 9.16 and 9.28): far glass, radius 28, 8 px in on every side, 12 below the
 * plate. Its height follows its rows over 240 ms on `out`, 70 ms in (the re-flow, 7.3), measured from the rows
 * as they lay out; the first height is set at once. As its last rows leave it fades over 160 ms (`ease-out`)
 * before the note comes, and it comes back over 240 ms (7.5, 7.6). The glass fills the animated box, so it
 * grows and shrinks with it. Web: `inbox-tray.tsx`.
 */
export const InboxNativeTray = ({
  look,
  reduced,
  fading,
  children,
}: {
  look: GlassLook;
  reduced: boolean;
  fading: boolean;
  children: ReactNode;
}) => {
  const { style, onLayout } = useInboxNativeTray(reduced, fading);
  return (
    <Animated.View style={[{ marginTop: GD_LIST.tray.gapBelowPlate }, style]}>
      <GdFarPlate
        look={look}
        radius={GD_LIST.tray.radius}
        style={{ position: 'absolute', inset: 0 }}
      />
      <View
        onLayout={onLayout}
        style={{ paddingVertical: GD_LIST.tray.padY, paddingHorizontal: GD_LIST.tray.padX }}
      >
        {children}
      </View>
    </Animated.View>
  );
};
