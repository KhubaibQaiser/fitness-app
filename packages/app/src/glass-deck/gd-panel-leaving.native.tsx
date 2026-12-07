import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';
import { useGdPanelLeaving } from './use-gd-panel-leaving.native';

/** Native: the old content, out of the flow at the panel's padding, fading and sliding out (9.10). Hidden from assistive technology and inert. */
export const GdPanelLeaving = ({
  contentKey,
  outTo,
  onLeft,
  children,
}: {
  contentKey: string;
  outTo: number;
  onLeft: (key: string) => void;
  children: ReactNode;
}) => (
  <Animated.View
    pointerEvents="none"
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
    style={[
      {
        position: 'absolute',
        start: GD_FORM.panel.padding,
        end: GD_FORM.panel.padding,
        top: GD_FORM.panel.padding,
        gap: GD_FORM.panel.gap,
      },
      useGdPanelLeaving(contentKey, outTo, onLeft),
    ]}
  >
    {children}
  </Animated.View>
);
