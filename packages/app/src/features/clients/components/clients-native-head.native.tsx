import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { clientsNativeHead } from '../clients-native-list';
import type { ClientsScreenModel } from '../use-clients-screen';
import { ClientsPlate } from './clients-plate';
import { ClientsTitleRow } from './clients-title-row';

/**
 * The native roster's head (design.md 5.1, 5.2): the title row and the search plate, held at the column's top once
 * the title row has gone. Inside the scroller a drag on the plate scrolls the list
 * (https://reactnative.dev/docs/scrollview), and VoiceOver reaches the search before the rows. The list draws
 * the head over the rows (`ListHeaderComponentStyle`), so rows pass under the plate.
 */
export const ClientsNativeHead = ({
  m,
  plateStyle,
}: {
  m: ClientsScreenModel;
  /** Holds the plate at the column's top once the title row has gone (`clientsPlateHold`). */
  plateStyle: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;
}) => {
  const head = clientsNativeHead(m.layout);
  return (
    <View style={{ height: head.height }}>
      <ClientsTitleRow m={m} />
      <Animated.View
        style={[{ position: 'absolute', top: m.layout.titleHeight, start: 0, end: 0 }, plateStyle]}
      >
        <ClientsPlate m={m} />
      </Animated.View>
    </View>
  );
};
