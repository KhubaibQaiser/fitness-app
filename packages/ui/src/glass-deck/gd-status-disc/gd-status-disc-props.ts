import type { ViewStyle } from 'react-native';
import type { GdIconName } from '../gd-icon/gd-icon-shapes';
import type { GdIconUse } from '../gd-icon/gd-icon-strokes';
import { GD_RADIUS_ROUND } from '../radii';
import type { GdColors } from '../use-gd-colors';

export type GdStatus = {
  icon: Extract<GdIconName, 'caution' | 'alert'>;
  status: Extract<keyof GdColors, 'over' | 'flag'>;
};

export const GD_FAILED: GdStatus = { icon: 'alert', status: 'flag' };
export const GD_UNSURE: GdStatus = { icon: 'caution', status: 'over' };

export type GdStatusDiscProps = {
  mark: GdStatus;
  size: number;
  use: GdIconUse;
  margins?: Pick<ViewStyle, 'marginStart' | 'marginEnd' | 'marginTop'>;
};

export const GD_DISC_GROW = { from: 0.4, delayMs: 80 } as const;

export const gdStatusDiscBox = (size: number) =>
  ({
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: GD_RADIUS_ROUND,
    alignItems: 'center',
    justifyContent: 'center',
  }) as const satisfies ViewStyle;
