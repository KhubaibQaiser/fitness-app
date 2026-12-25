'use client';

import { Pressable, Text } from 'react-native';
import { GD_UNDERLINE, gdTextProps } from '../../glass-deck/gd-text-props';
import { gdTextStyle } from '../../glass-deck/text-style';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { TOAST_LOOK, TOAST_STAY } from '../toast-layout';
import type { ToastStayButtonState } from './toast-content';

const { action } = TOAST_LOOK;
const { marginTop, marginBottom, marginStart } = TOAST_STAY.button;

export const ToastStayButton = ({ label, isBusy, onPress }: ToastStayButtonState) => {
  const c = useGdColors();
  const words = gdTextProps(gdTextStyle('kindLabel', 'phone'), isBusy ? c.ink2 : c.ink);
  return (
    <Pressable
      role="button"
      disabled={isBusy}
      onPress={onPress}
      style={{
        alignSelf: 'flex-start',
        justifyContent: 'center',
        minHeight: action.minHeight,
        paddingHorizontal: action.padX,
        borderRadius: action.radius,
        marginTop,
        marginBottom,
        marginStart,
      }}
    >
      <Text {...words} style={isBusy ? words.style : [words.style, GD_UNDERLINE]}>
        {label}
      </Text>
    </Pressable>
  );
};
