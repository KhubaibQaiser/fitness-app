'use client';

import { Text } from 'react-native';
import { YStack } from 'tamagui';
import { gdTextProps } from '../../glass-deck/gd-text-props';
import { gdTextStyle } from '../../glass-deck/text-style';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { TOAST_LOOK } from '../toast-layout';

export const ToastWords = ({ title, detail }: { title: string; detail: string | undefined }) => {
  const c = useGdColors();
  const twoLine = detail !== undefined;
  return (
    <YStack flexShrink={1} minWidth={0}>
      <Text
        numberOfLines={TOAST_LOOK.lines.title}
        {...gdTextProps(gdTextStyle('toastText', 'phone', twoLine), c.ink)}
      >
        {title}
      </Text>
      {twoLine ? (
        <Text
          numberOfLines={TOAST_LOOK.lines.detail}
          {...gdTextProps(gdTextStyle('toastDetail', 'phone'), c.ink2)}
        >
          {detail}
        </Text>
      ) : null}
    </YStack>
  );
};
