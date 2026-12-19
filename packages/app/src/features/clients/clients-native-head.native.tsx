import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { gdPlateHeight } from '@gymos/ui';
import { ClientsChipNote } from './clients-chip-note';
import { clientsEmptyNote } from './clients-copy';
import { clientsNativeHead, type ClientsNativeShows } from './clients-native-list';
import { ClientsPlate } from './clients-plate';
import { ClientsTitleRow } from './clients-title-row';
import type { ClientsScreenModel } from './use-clients-screen';

/**
 * The native roster's head (design.md 5.1, 5.2): the title row and the search plate, held at the column's top once
 * the title row has gone. Inside the scroller a drag on the plate scrolls the list
 * (https://reactnative.dev/docs/scrollview), and VoiceOver reaches the search before the rows. The list draws
 * the head over the rows (`ListHeaderComponentStyle`), so rows pass under the plate. A bare column (states 6, 7)
 * is the title row alone; nobody in the answer (states 8 to 10) puts the note under the plate (design.md 6).
 */
export const ClientsNativeHead = ({
  m,
  shows,
  plateStyle,
}: {
  m: ClientsScreenModel;
  shows: ClientsNativeShows;
  /** Holds the plate at the column's top once the title row has gone (`clientsPlateHold`). */
  plateStyle: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;
}) => {
  if (shows === 'note') return <ClientsTitleRow m={m} />;
  const plate = (
    <Animated.View
      style={[{ position: 'absolute', top: m.layout.titleHeight, start: 0, end: 0 }, plateStyle]}
    >
      <ClientsPlate m={m} />
    </Animated.View>
  );
  if (shows === 'chipNote')
    return (
      <View>
        <ClientsTitleRow m={m} />
        <View style={{ height: gdPlateHeight() }} />
        <ClientsChipNote
          m={m}
          note={clientsEmptyNote({ q: m.q, show: m.show, all: m.roster.counts?.all ?? 0 })}
        />
        {plate}
      </View>
    );
  return (
    <View style={{ height: clientsNativeHead(m.layout).height }}>
      <ClientsTitleRow m={m} />
      {plate}
    </View>
  );
};
