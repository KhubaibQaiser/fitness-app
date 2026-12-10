import { View } from 'react-native';
import type { GdSpringEnterProps } from './gd-enter-types';

/** The box of `GdSpringEnter` with no entrance: for a part that is already on screen when it mounts. */
export const GdStill = ({ children, style }: GdSpringEnterProps) => (
  <View style={style}>{children}</View>
);
