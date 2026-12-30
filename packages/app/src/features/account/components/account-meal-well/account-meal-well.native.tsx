import { Text, View } from 'react-native';
import { GdIcon } from '@gymos/ui';
import { GdPressable } from '../../../../glass-deck/gd-pressable/gd-pressable';
import { GdWellSection } from '../../../../glass-deck/gd-well-section/gd-well-section';
import { useAccountLook } from '../../use-account-look.native';

/** Native: Meal planner (Account 5.15): one link row (shared 9.32) to the meal naming editor. Web: `account-meal-well.tsx`. */
export const AccountMealWell = ({ onOpen }: { onOpen: () => void }) => {
  const s = useAccountLook();
  return (
    <GdWellSection icon="food" title="Meal planner">
      <GdPressable
        accessibilityRole="button"
        accessibilityLabel="Meal naming instructions"
        accessibilityHint="How meals are named and described in your plans."
        onPress={onOpen}
        style={{ marginHorizontal: -8 }}
        contentStyle={s.link}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.rowName}>Meal naming instructions</Text>
          <Text style={s.small}>How meals are named and described in your plans.</Text>
        </View>
        <GdIcon name="rightArrow" color={s.c.ink2} />
      </GdPressable>
    </GdWellSection>
  );
};
