import { View } from 'react-native';
import { TodayPhone } from './components/today-phone/today-phone.native';
import { useSkyFocus } from './use-sky-focus.native';
import { useTodayScreen } from './use-today-screen.native';

/**
 * Glass Deck Today on iPhone and Android (docs/revamp/design/today/design.md), the phone layout at every
 * width. The coach shell draws the sky, the glass provider, the Gesture Handler root the card's drag and turn
 * need, and the dock around it (shared 9.3 "On native", O409). Web: `today-deck-screen.tsx`.
 */
export const TodayNativeScreen = () => {
  const m = useTodayScreen();
  useSkyFocus();
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <TodayPhone m={m} />
    </View>
  );
};
