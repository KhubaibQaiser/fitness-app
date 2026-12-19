import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { useAccountLook } from './use-account-look.native';
import { useAccountScreen } from './use-account-screen';

/**
 * Native: the Account screen's model, its look, the top safe area and the entrance. `rising` is true for the
 * one commit in which the account first has loaded (or failed), so the blocks on show then rise, once per
 * visit, and a block that appears later (after "Try again") does not (7.1). iOS has no live region, so each
 * new sentence of the model's `say` is announced (Account 9.2;
 * https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility). Web: the `aria-live` view.
 */
export const useAccountNativeScreen = () => {
  const m = useAccountScreen();
  const look = useAccountLook();
  const { top } = useSafeAreaInsets();
  const [played, setPlayed] = useState(false);
  const rising = !m.loading && !played;
  useEffect(() => {
    if (rising) setPlayed(true);
  }, [rising]);
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return { m, look, top, rising };
};
