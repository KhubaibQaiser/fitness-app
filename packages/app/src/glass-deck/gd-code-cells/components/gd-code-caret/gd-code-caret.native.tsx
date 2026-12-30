import Animated from 'react-native-reanimated';
import { GD_FORM } from '@gymos/ui';
import { useGdCaret } from './use-gd-caret.native';

const { caret } = GD_FORM.cells;

/** Native: the blinking caret of the active empty code cell (9.13): 1.5 by 24, radius 1. Web: a plain view with the `gd-caret` class. */
export const GdCodeCaret = ({ color, reduced }: { color: string; reduced: boolean }) => (
  <Animated.View
    style={[
      {
        width: caret.width,
        height: caret.height,
        borderRadius: caret.radius,
        backgroundColor: color,
      },
      useGdCaret(reduced),
    ]}
  />
);
