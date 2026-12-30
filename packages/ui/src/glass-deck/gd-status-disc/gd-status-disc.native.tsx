import Animated from 'react-native-reanimated';
import { GdIcon } from '../gd-icon/gd-icon';
import { useGdColors } from '../use-gd-colors';
import { gdStatusDiscBox, type GdStatusDiscProps } from './gd-status-disc-props';
import { useGdStatusDisc } from './use-gd-status-disc.native';

export const GdStatusDisc = ({ mark, size, use, margins }: GdStatusDiscProps) => {
  const c = useGdColors();
  const grow = useGdStatusDisc();
  return (
    <Animated.View
      style={[gdStatusDiscBox(size), margins, { backgroundColor: c[mark.status] }, grow]}
    >
      <GdIcon name={mark.icon} use={use} color={c.base} />
    </Animated.View>
  );
};
