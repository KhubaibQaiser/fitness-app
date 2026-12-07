import { StyleSheet, View } from 'react-native';
import { GlassProvider, GlassTarget } from '@gymos/platform';
import { GlassDeckSky } from '@gymos/ui';
import { GdDock } from '../../glass-deck/gd-dock';
import { GestureRoot } from '../shell/gesture-root.native';
import { TodayPhone } from './today-phone.native';
import { useSkyFocus } from './use-sky-focus.native';
import { useTodayScreen } from './use-today-screen.native';

/**
 * Glass Deck Today on iPhone and Android (docs/revamp/design/today/design.md), the phone layout at every
 * width. Its own Gesture Handler root for the card's drag and turn. The sky is the glass's blur target
 * (Android blurs only a `GlassTarget`; iOS blurs whatever is behind), and every surface sits beside it under
 * the same provider. Web: `today-deck-screen.tsx`.
 */
export const TodayNativeScreen = () => {
  const m = useTodayScreen();
  useSkyFocus();
  return (
    <GestureRoot>
      <GlassProvider>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <GlassTarget style={StyleSheet.absoluteFill}>
            <GlassDeckSky />
          </GlassTarget>
          <TodayPhone m={m} />
          <GdDock key={m.entrance} active="/" onNavigate={m.navigate} />
        </View>
      </GlassProvider>
    </GestureRoot>
  );
};
