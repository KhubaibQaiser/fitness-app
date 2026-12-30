import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { useAccountLook } from './use-account-look.native';
import { useAccountScreen } from './use-account-screen';

/**
 * Native: the Account screen's model, its look, the top safe area and the entrance. `visit` counts the times
 * the route has come into focus (the route file's `useFocusEffect`): the tab stays mounted, so arriving from
 * another dock item is a new visit, as web's route change is. `rising` is true for the one commit in which a
 * visit first has the account loaded (or failed), so the blocks on show then rise once per visit, and a block
 * that appears later in the same visit (after "Try again") does not (7.1). iOS has no live region, so each
 * new sentence of the model's `say` is announced (Account 9.2;
 * https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility). Web: the `aria-live` view.
 */
export const useAccountNativeScreen = (visit: number) => {
  const m = useAccountScreen();
  const look = useAccountLook();
  const { top } = useSafeAreaInsets();
  const [played, setPlayed] = useState<number | null>(null);
  const rising = !m.loading && played !== visit;
  useEffect(
    function markAccountEntranceCommitted() {
      if (rising) setPlayed(visit);
    },
    [rising, visit],
  );
  useEffect(
    function announceAccountStatus() {
      if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
    },
    [m.say],
  );
  return { m, look, top, rising };
};
