import { View, type TextStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useGdRoll } from './use-gd-roll';
import { useGdRollMotion } from './use-gd-roll-motion.native';

/**
 * Native: a figure that rolls when `value` changes (10.4), two stacked `Animated.Text`. `style` must give
 * `lineHeight`: the travel is 80% of it and the box clips to it. The new figure is in the flow and sets the
 * box; the old one sits over it, hidden from screen readers and invisible once it has left. A caller's
 * `opacity` is laid on the clipping box.
 */
export const GdRoll = ({
  value,
  style,
  lineHeight,
  ready = true,
}: {
  value: string;
  style?: TextStyle;
  lineHeight: number;
  ready?: boolean;
}) => {
  const { previous, dir, count } = useGdRoll(value, ready);
  const { oldStyle, newStyle } = useGdRollMotion(count, previous !== null, dir, lineHeight);
  // The caller's opacity (a hidden count, a dimmed chip) sits on the box, so the roll's own fades cannot undo it.
  const { opacity, ...own } = style ?? {};
  const text = [own, { lineHeight }];
  return (
    // No `alignSelf` of its own: the parent places the box (the ring centres its figure).
    <View style={{ overflow: 'hidden', ...(opacity === undefined ? {} : { opacity }) }}>
      <Animated.Text style={[text, newStyle]}>{value}</Animated.Text>
      {previous === null ? null : (
        <Animated.Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[text, { position: 'absolute', start: 0, top: 0 }, oldStyle]}
        >
          {previous}
        </Animated.Text>
      )}
    </View>
  );
};
