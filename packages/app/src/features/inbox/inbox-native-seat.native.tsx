import Animated, { type SharedValue } from 'react-native-reanimated';
import { GD_RADIUS_ROUND, GdIcon, type GdColors } from '@gymos/ui';
import { useInboxNativeSeat } from './use-inbox-native-seat.native';

/**
 * The swipe's seat behind a pulled row (shared 9.28): 28 round, 16 from the row's right, `field` with the seat's
 * edge and an `ink` check; armed, `lens` and no edge. Its motion: `use-inbox-native-seat.native.ts`.
 */
export const InboxNativeSeat = ({
  pull,
  pop,
  c,
  reduced,
}: {
  pull: SharedValue<number>;
  pop: SharedValue<number>;
  c: GdColors;
  reduced: boolean;
}) => {
  const { seat, ink, onLens } = useInboxNativeSeat(pull, pop, c, reduced);
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute',
          end: 16,
          top: '50%',
          marginTop: -14,
          width: 28,
          height: 28,
          borderRadius: GD_RADIUS_ROUND,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },
        seat,
      ]}
    >
      <Animated.View style={ink}>
        <GdIcon name="check" use="kind" color={c.ink} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute' }, onLens]}>
        <GdIcon name="check" use="kind" color={c.onLens} />
      </Animated.View>
    </Animated.View>
  );
};
