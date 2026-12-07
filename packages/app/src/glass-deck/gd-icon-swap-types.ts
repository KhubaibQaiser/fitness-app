import type { ViewStyle } from 'react-native';
import type { GdIconName } from '@gymos/ui';

export type GdIconSwapProps = {
  /** The icons that can be shown; each stays mounted and only the one named by `value` is visible. */
  icons: readonly GdIconName[];
  value: GdIconName;
  color: string;
};

export type GdIconSwapItemProps = {
  name: GdIconName;
  active: boolean;
  color: string;
};

/** Each icon fills its parent and sits centred, so they turn about the same point; a touch passes through to the control. */
export const GD_ICON_SWAP_FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
} as const satisfies ViewStyle;
