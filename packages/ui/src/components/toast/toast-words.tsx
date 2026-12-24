'use client';

import { Text } from 'react-native';
import { YStack } from 'tamagui';
import { gdTextProps } from '../../glass-deck/gd-text-props';
import { gdTextStyle } from '../../glass-deck/text-style';
import { useGdColors } from '../../glass-deck/use-gd-colors';

export const ToastWords = ({ title, detail }: { title: string; detail: string | undefined }) => {
  const c = useGdColors();
  const twoLine = detail !== undefined;
  return (
    <YStack flexShrink={1} minWidth={0}>
      <Text numberOfLines={2} {...gdTextProps(gdTextStyle('toastText', 'phone', twoLine), c.ink)}>
        {title}
      </Text>
      {twoLine ? (
        <Text {...gdTextProps(gdTextStyle('toastDetail', 'phone'), c.ink2)}>{detail}</Text>
      ) : null}
    </YStack>
  );
};
