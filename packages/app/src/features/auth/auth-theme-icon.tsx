'use client';

import { View, type ViewStyle } from 'react-native';
import { GdIcon, type GdIconName } from '@gymos/ui';
import { useAuthThemeIcon } from './use-auth-theme-icon';

const FILL = {
  position: 'absolute',
  top: 0,
  bottom: 0,
  start: 0,
  end: 0,
  alignItems: 'center',
  justifyContent: 'center',
  pointerEvents: 'none',
} as const satisfies ViewStyle;

/** Web: one icon of the theme toggle, in place over the other; it turns and scales as it leaves or arrives. */
export const AuthThemeIcon = ({
  name,
  active,
  color,
}: {
  name: GdIconName;
  active: boolean;
  color: string;
}) => {
  const icon = useAuthThemeIcon(active);
  return (
    <View ref={icon.node} style={[FILL, { opacity: active ? 1 : 0 }]}>
      <GdIcon name={name} color={color} />
    </View>
  );
};
