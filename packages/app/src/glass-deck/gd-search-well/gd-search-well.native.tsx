import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { GD_SEARCH, GdIcon } from '@gymos/ui';
import { useGdFieldMotion } from '../gd-field/use-gd-field-motion.native';
import type { GdSearchWellProps } from '../gd-search-plate/gd-search-plate-types';
import { useGdWellShadow } from '../gd-well-section/use-gd-well-shadow.native';
import { GdSearchClear } from './components/gd-search-clear/gd-search-clear';
import { useGdSearchWell } from './use-gd-search-well';

const { well } = GD_SEARCH;

/** Native: the search well (9.17). No key cap (a phone has no "/" key). Web: `gd-search-well.tsx`. */
export const GdSearchWell = (props: GdSearchWellProps) => {
  const w = useGdSearchWell(props);
  const { c, fieldFill } = w;
  const boxShadow = useGdWellShadow(w.focused ? { focusRing: c.focus } : {});
  const motion = useGdFieldMotion(w.focused, w.reduced, {
    well: c.well,
    field: fieldFill,
    ink2: c.ink2,
    ink: c.ink,
  });
  return (
    <Animated.View
      style={[
        {
          height: well.height,
          borderRadius: well.radius,
          boxShadow,
        },
        motion.wellStyle,
      ]}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          start: well.iconStart,
          top: 0,
          bottom: 0,
          justifyContent: 'center',
        }}
      >
        <GdIcon name="search" color={c.ink2} />
      </View>
      <TextInput
        ref={w.inner}
        accessibilityLabel={GD_SEARCH.label}
        role="searchbox"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        value={props.value}
        onChangeText={props.onChangeText}
        onSubmitEditing={props.onSubmit}
        onFocus={w.onFocus}
        onBlur={w.onBlur}
        placeholder={GD_SEARCH.placeholder}
        placeholderTextColor={c.placeholder}
        cursorColor={c.ink}
        selectionColor={c.ink}
        style={[
          w.text,
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            start: 0,
            end: 0,
            paddingStart: well.padStart,
            paddingEnd: well.padEnd,
            paddingVertical: 0,
            color: c.ink,
          },
        ]}
      />
      <GdSearchClear
        shown={w.hasValue}
        onPress={w.clear}
        ink={c.ink2}
        fill={fieldFill}
        edge={c.edge}
        reduced={w.reduced}
      />
    </Animated.View>
  );
};
