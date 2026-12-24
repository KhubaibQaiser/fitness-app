import type { ToastT } from '@tamagui/toast';
import { useEffect } from 'react';

export const ToastWaiting = ({ item, onGone }: { item: ToastT; onGone: () => void }) => {
  useEffect(() => {
    if (item.delete === true) onGone();
  }, [item.delete]);
  return null;
};
