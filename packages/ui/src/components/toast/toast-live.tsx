'use client';

import { useToasts } from '@tamagui/toast';
import { Text, View } from 'react-native';
import { toastPlace } from '../toast-layout';
import { toastContent } from './toast-content';
import { isFailedToast } from './toast-item-props';

const HIDDEN = {
  position: 'absolute',
  top: 0,
  start: 0,
  width: 1,
  height: 1,
  overflow: 'hidden',
} as const;
const UNSEEN = { color: 'transparent' } as const;

export const ToastLive = () => {
  const { toasts } = useToasts();
  const said = toasts
    .filter((item, index) => toastPlace(index, toasts.length) !== null && !isFailedToast(item))
    .reverse();
  return (
    <View testID="gymos-toast-live" aria-live="polite" pointerEvents="none" style={HIDDEN}>
      {said.map((item) => {
        const { title, detail } = toastContent(item);
        return (
          <Text key={item.id} style={UNSEEN}>
            {detail === undefined ? title : `${title} ${detail}`}
          </Text>
        );
      })}
    </View>
  );
};
