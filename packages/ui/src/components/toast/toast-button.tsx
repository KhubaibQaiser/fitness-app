'use client';

import { useRef } from 'react';
import { Pressable, Text } from 'react-native';
import { gdTextProps } from '../../glass-deck/gd-text-props';
import { gdTextStyle } from '../../glass-deck/text-style';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { TOAST_LOOK } from '../toast-layout';

const { action } = TOAST_LOOK;

export const ToastButton = ({ label, onPress }: { label: string; onPress: () => void }) => {
  const words = gdTextProps(gdTextStyle('kindLabel', 'phone'), useGdColors().ink);
  const isPressed = useRef(false);
  return (
    <Pressable
      role="button"
      onPress={() => {
        if (isPressed.current) return;
        isPressed.current = true;
        onPress();
      }}
      style={{
        flexShrink: 0,
        alignSelf: 'center',
        justifyContent: 'center',
        minHeight: action.minHeight,
        paddingHorizontal: action.padX,
        borderRadius: action.radius,
        marginVertical: action.marginY,
        marginStart: action.marginStart,
        marginEnd: action.marginEnd,
      }}
    >
      <Text {...words} style={[words.style, { textDecorationLine: 'underline' }]}>
        {label}
      </Text>
    </Pressable>
  );
};
