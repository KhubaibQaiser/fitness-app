import type { ToastT } from '@tamagui/toast';
import type { ToastSurface } from '../toast-card';

export type ToastItemProps = {
  item: ToastT;
  place: number;
  surface: ToastSurface;
  onGone: () => void;
};

export const toastRole = (item: ToastT): 'alert' | 'status' =>
  item.type === 'error' ? 'alert' : 'status';
