import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_SEARCH, GdIcon, insetRing } from '@gymos/ui';
import { GdPressable } from '../../../gd-pressable/gd-pressable';
import { useGdSearchClear } from './use-gd-search-clear.native';

const { clear } = GD_SEARCH;

/** Native: the search well's clear button (9.17). Web: `gd-search-clear.tsx`. */
export const GdSearchClear = ({
  shown,
  onPress,
  ink,
  fill,
  edge,
  reduced,
}: {
  shown: boolean;
  onPress: () => void;
  ink: string;
  fill: string;
  edge: string;
  reduced: boolean;
}) => {
  const style = useGdSearchClear(shown, reduced);
  return (
    <Animated.View
      pointerEvents={shown ? 'auto' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
      style={[
        { position: 'absolute', top: 0, end: 0, width: clear.target, height: clear.target },
        style,
      ]}
    >
      <GdPressable
        role="button"
        aria-label={GD_SEARCH.clearLabel}
        fill
        onPress={onPress}
        style={{ width: clear.target, height: clear.target }}
        contentStyle={{ alignItems: 'center', justifyContent: 'center' }}
      >
        <View
          style={{
            width: clear.disc,
            height: clear.disc,
            borderRadius: clear.disc / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: fill,
            boxShadow: [insetRing(edge)],
          }}
        >
          <GdIcon name="x" use="clearSearch" color={ink} />
        </View>
      </GdPressable>
    </Animated.View>
  );
};
