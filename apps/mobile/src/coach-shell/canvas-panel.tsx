import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { getAppRouteChromePolicy } from '@gymos/app/features/shell/route-chrome-policy';
import { useSafeAreaInsets } from '@gymos/platform';
import { GD_DOCK, YStack } from '@gymos/ui';

/**
 * The plain `bg.canvas` panel a screen not yet rebuilt stands on (shared 9.33 "On native", O409): from the top to
 * 84 plus the bottom safe area above the bottom, so the dock floats on the sky below it, as on web. The screen
 * keeps its native stack header and large title inside it. A task screen has no dock under it, so the panel runs to the
 * bottom edge there (the screen's footer takes the home-indicator inset).
 */
export const CanvasPanel = ({ children }: { children: ReactNode }) => {
  const { bottom } = useSafeAreaInsets();
  const dockShown = getAppRouteChromePolicy(usePathname()).allowMobileTabBar;
  return (
    <YStack
      position="absolute"
      top={0}
      left={0}
      right={0}
      bottom={dockShown ? GD_DOCK.clearBelowPhone + bottom : 0}
      overflow="hidden"
      backgroundColor="bgCanvas"
    >
      {children}
    </YStack>
  );
};
