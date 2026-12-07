import type { ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { GdIcon, type GdIconName } from '@gymos/ui';
import { useAuthThemeIcon } from './use-auth-theme-icon.native';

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

/** Native: one icon of the theme toggle, in place over the other. Web: `auth-theme-icon.tsx`. */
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
    <Animated.View style={[FILL, icon.style]}>
      <GdIcon name={name} color={color} />
    </Animated.View>
  );
};
