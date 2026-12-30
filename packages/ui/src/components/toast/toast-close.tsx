'use client';

import { Pressable } from 'react-native';
import { GdIcon } from '../../glass-deck/gd-icon/gd-icon';
import { GD_RADIUS_ROUND } from '../../glass-deck/radii';
import { useGdColors } from '../../glass-deck/use-gd-colors';
import { TOAST_STAY } from './toast-layout';

const { size, marginTop, marginEnd } = TOAST_STAY.close;

export const ToastClose = ({ onPress }: { onPress: () => void }) => (
  <Pressable
    role="button"
    aria-label="Close"
    onPress={onPress}
    style={{
      flexShrink: 0,
      width: size,
      height: size,
      marginTop,
      marginEnd,
      borderRadius: GD_RADIUS_ROUND,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <GdIcon name="x" use="toastClose" color={useGdColors().ink2} />
  </Pressable>
);
