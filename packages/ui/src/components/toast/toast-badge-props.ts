import type { ViewStyle } from 'react-native';
import { GD_RADIUS_ROUND } from '../../glass-deck/radii';
import { TOAST_LOOK, type ToastMark } from '../toast-layout';

const { size, marginStart, marginEnd, twoLineTop } = TOAST_LOOK.badge;

export type ToastBadgeProps = {
  mark: Extract<ToastMark, { kind: 'badge' }>;
  twoLine: boolean;
};

export const toastBadgeBox = (twoLine: boolean) =>
  ({
    width: size,
    height: size,
    borderRadius: GD_RADIUS_ROUND,
    marginStart,
    marginEnd,
    marginTop: twoLine ? twoLineTop : 0,
    alignItems: 'center',
    justifyContent: 'center',
  }) as const satisfies ViewStyle;
