import Animated from 'react-native-reanimated';
import { GdIcon } from '@gymos/ui';
import { GD_ICON_SWAP_FILL, type GdIconSwapItemProps } from '../../gd-icon-swap-types';
import { useGdIconSwapItem } from './use-gd-icon-swap-item.native';

/** Native: one icon of a swap, in place over the others. Web: `gd-icon-swap-item.tsx`. */
export const GdIconSwapItem = ({ name, active, color }: GdIconSwapItemProps) => {
  const item = useGdIconSwapItem(active);
  return (
    <Animated.View style={[GD_ICON_SWAP_FILL, item.style]}>
      <GdIcon name={name} color={color} />
    </Animated.View>
  );
};
