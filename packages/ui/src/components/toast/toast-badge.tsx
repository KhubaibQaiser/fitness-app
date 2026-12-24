'use client';

import { View } from 'tamagui';
import { GdIcon } from '../../glass-deck/gd-icon';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { toastBadgeBox, type ToastBadgeProps } from './toast-badge-props';
import { useToastBadge } from './use-toast-badge';

export const ToastBadge = ({ mark, twoLine }: ToastBadgeProps) => {
  const c = useGdColors();
  const ref = useToastBadge();
  return (
    <View ref={ref} style={{ ...toastBadgeBox(twoLine), backgroundColor: c[mark.status] }}>
      <GdIcon name={mark.icon} use="toast" color={c.base} />
    </View>
  );
};
