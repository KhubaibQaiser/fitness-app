import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import { useAccountLook } from './use-account-look.native';
import { useAccountScreen } from './use-account-screen';

/**
 * Native: the Account screen's model, its look and the top safe area. iOS has no live region, so each new
 * sentence of the model's `say` is announced (Account 9.2;
 * https://reactnative.dev/docs/accessibilityinfo#announceforaccessibility). Web: the `aria-live` view.
 */
export const useAccountNativeScreen = () => {
  const m = useAccountScreen();
  const look = useAccountLook();
  const { top } = useSafeAreaInsets();
  useEffect(() => {
    if (m.say !== '') AccessibilityInfo.announceForAccessibility(m.say);
  }, [m.say]);
  return { m, look, top };
};
