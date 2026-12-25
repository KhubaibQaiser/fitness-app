'use client';

import { View } from 'tamagui';
import { ToastCard } from '../toast-card';
import { TOAST_LOOK } from '../toast-layout';
import { isFailedToast, type ToastItemProps } from './toast-item-props';
import { useToastItem } from './use-toast-item';

export const ToastItem = ({ item, surface, onArrive, onGone }: ToastItemProps) => {
  const { frameRef, gripRef, leave } = useToastItem(item, onGone, onArrive);
  return (
    <View
      ref={frameRef}
      testID="gymos-toast"
      {...(isFailedToast(item) ? { role: 'alert' } : {})}
      maxWidth="100%"
      pointerEvents="auto"
    >
      <View
        ref={gripRef}
        tabIndex={0}
        borderRadius={TOAST_LOOK.radius}
        cursor="grab"
        userSelect="none"
        touchAction="pan-y"
      >
        <ToastCard item={item} surface={surface} onClose={leave} />
      </View>
    </View>
  );
};
