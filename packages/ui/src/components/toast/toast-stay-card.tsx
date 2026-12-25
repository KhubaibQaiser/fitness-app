'use client';

import { View } from 'react-native';
import { TOAST_LOOK, TOAST_STAY, type ToastMark } from '../toast-layout';
import { ToastBadge } from './toast-badge';
import { ToastClose } from './toast-close';
import type { toastContent, ToastStay } from './toast-content';
import { ToastStayButton } from './toast-stay-button';
import { ToastWords } from './toast-words';

type ToastStayCardProps = Pick<ReturnType<typeof toastContent>, 'title' | 'detail'> & {
  mark: ToastMark | null;
  stay: ToastStay;
  onClose: () => void;
};

export const ToastStayCard = ({ title, detail, mark, stay, onClose }: ToastStayCardProps) => (
  <>
    {mark?.kind === 'badge' ? <ToastBadge mark={mark} top={0} /> : null}
    <View style={{ flexShrink: 1, minWidth: 0, gap: TOAST_LOOK.gap }}>
      <View style={{ minHeight: TOAST_STAY.wordsMinHeight, paddingTop: TOAST_STAY.wordsTop }}>
        <ToastWords title={title} detail={detail} />
      </View>
      <ToastStayButton {...stay.button} />
    </View>
    <ToastClose onPress={onClose} />
  </>
);
