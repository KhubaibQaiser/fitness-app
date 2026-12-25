import { Toast } from '@tamagui/toast';
import { View } from 'react-native';
import { ToastCard } from '../toast-card';
import { toastStay } from './toast-content';
import { isFailedToast, type ToastItemProps } from './toast-item-props';
import { useToastTime } from './use-toast-time.native';

export const ToastItem = ({ item, place, surface, onGone }: ToastItemProps) => {
  const close = () => {
    toastStay(item)?.onLeave();
    onGone();
  };
  return (
    <Toast.Item
      toast={item}
      index={place}
      alignItems="flex-end"
      {...(isFailedToast(item)
        ? { role: 'alert', 'aria-live': 'assertive' }
        : { role: 'none', 'aria-live': 'off' })}
    >
      <View testID="gymos-toast" style={{ maxWidth: '100%' }} {...useToastTime(item, onGone)}>
        <ToastCard item={item} surface={surface} onClose={close} />
      </View>
    </Toast.Item>
  );
};
