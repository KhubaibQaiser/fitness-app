'use client';

import { View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GD_ICON_SWAP_FILL, type GdIconSwapItemProps } from './gd-icon-swap-types';
import { useGdIconSwapItem } from './use-gd-icon-swap-item';

/** Web: one icon of a swap, in place over the others. Native: `.native.tsx`. */
export const GdIconSwapItem = ({ name, active, color }: GdIconSwapItemProps) => {
  const item = useGdIconSwapItem(active);
  return (
    <View ref={item.node} style={[GD_ICON_SWAP_FILL, { opacity: active ? 1 : 0 }]}>
      <GdIcon name={name} color={color} />
    </View>
  );
};
