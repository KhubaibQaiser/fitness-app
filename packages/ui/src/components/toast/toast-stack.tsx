'use client';

import { Toast, useToasts } from '@tamagui/toast';
import type { ToastSurface } from '../toast-card';
import { toastPlace } from '../toast-layout';
import { ToastItem } from './toast-item';
import type { ToastItemProps } from './toast-item-props';
import { ToastWaiting } from './toast-waiting';

export const ToastStack = ({
  surface,
  onArrive,
}: {
  surface: ToastSurface;
  onArrive: ToastItemProps['onArrive'];
}) => {
  const { toasts } = useToasts();
  return (
    <Toast.List
      renderItem={({ toast: item, index, handleClose }) => {
        const place = toastPlace(index, toasts.length);
        return place === null ? (
          <ToastWaiting key={item.id} item={item} onGone={handleClose} />
        ) : (
          <ToastItem
            key={item.id}
            item={item}
            place={place}
            surface={surface}
            onArrive={onArrive}
            onGone={handleClose}
          />
        );
      }}
    />
  );
};
