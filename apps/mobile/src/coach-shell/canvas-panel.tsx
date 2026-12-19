import type { ReactNode } from 'react';
import { useSafeAreaInsets } from '@gymos/platform';
import { GD_DOCK, YStack } from '@gymos/ui';

/**
 * The plain `bg.canvas` panel a screen not yet rebuilt stands on (shared 9.33 "On native", O409): from the top to
 * 84 plus the bottom safe area above the bottom, so the dock floats on the sky below it, as on web. The screen
 * keeps its native stack header and large title inside it.
 */
export const CanvasPanel = ({ children }: { children: ReactNode }) => {
  const { bottom } = useSafeAreaInsets();
  return (
    <YStack
      position="absolute"
      top={0}
      left={0}
      right={0}
      bottom={GD_DOCK.clearBelowPhone + bottom}
      overflow="hidden"
      backgroundColor="bgCanvas"
    >
      {children}
    </YStack>
  );
};
