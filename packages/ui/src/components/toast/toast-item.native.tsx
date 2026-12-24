import { Toast } from '@tamagui/toast';
import { View } from 'tamagui';
import { ToastCard } from '../toast-card';
import { toastRole, type ToastItemProps } from './toast-item-props';

export const ToastItem = ({ item, place, surface, onGone }: ToastItemProps) => (
  <Toast.Item toast={item} index={place} alignItems="flex-end">
    <View testID="gymos-toast" role={toastRole(item)} maxWidth="100%">
      <ToastCard item={item} surface={surface} onClose={onGone} />
    </View>
  </Toast.Item>
);
