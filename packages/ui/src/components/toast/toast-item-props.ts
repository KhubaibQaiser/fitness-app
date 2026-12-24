import type { ToastT } from '@tamagui/toast';
import type { ToastSurface } from '../toast-card';
import type { ToastVariant } from '../toast-layout';

export type ToastItemProps = {
  item: ToastT;
  place: number;
  surface: ToastSurface;
  onArrive: ((kind: ToastVariant) => void) | undefined;
  onGone: () => void;
};

export const isFailedToast = (item: ToastT): boolean => item.type === 'error';
