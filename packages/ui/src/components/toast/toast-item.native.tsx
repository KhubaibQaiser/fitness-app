import { Toast } from '@tamagui/toast';
import { View } from 'react-native';
import { ToastCard } from '../toast-card';
import { toastRole, type ToastItemProps } from './toast-item-props';
import { useToastTime } from './use-toast-time.native';

export const ToastItem = ({ item, place, surface, onGone }: ToastItemProps) => {
  const role = toastRole(item);
  return (
    <Toast.Item
      toast={item}
      index={place}
      alignItems="flex-end"
      role={role}
      aria-live={role === 'alert' ? 'assertive' : 'polite'}
    >
      <View testID="gymos-toast" style={{ maxWidth: '100%' }} {...useToastTime(item, onGone)}>
        <ToastCard item={item} surface={surface} onClose={onGone} />
      </View>
    </Toast.Item>
  );
};
