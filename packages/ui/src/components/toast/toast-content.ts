import type { ToastT } from '@tamagui/toast';

const wordsOf = (part: ToastT['title']): string => {
  const value = typeof part === 'function' ? part() : part;
  return typeof value === 'string' ? value : '';
};

const isPress = (value: unknown): value is () => void => typeof value === 'function';

const actionOf = (item: ToastT): { label: string; onPress: () => void } | undefined => {
  const label = item.data?.label;
  const onPress = item.data?.onPress;
  if (typeof label !== 'string' || !isPress(onPress)) return undefined;
  return { label, onPress };
};

export const toastContent = (item: ToastT) => ({
  title: wordsOf(item.title),
  detail: item.description === undefined ? undefined : wordsOf(item.description),
  action: actionOf(item),
});
