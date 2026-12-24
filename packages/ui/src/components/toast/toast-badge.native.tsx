import Animated from 'react-native-reanimated';
import { GdIcon } from '../../glass-deck/gd-icon';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { toastBadgeBox, type ToastBadgeProps } from './toast-badge-props';
import { useToastBadge } from './use-toast-badge.native';

export const ToastBadge = ({ mark, twoLine }: ToastBadgeProps) => {
  const c = useGdColors();
  const grow = useToastBadge();
  return (
    <Animated.View style={[toastBadgeBox(twoLine), { backgroundColor: c[mark.status] }, grow]}>
      <GdIcon name={mark.icon} use="toast" color={c.base} />
    </Animated.View>
  );
};
