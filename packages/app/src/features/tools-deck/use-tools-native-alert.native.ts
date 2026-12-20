import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Native: says an alert's words when they appear or change. iOS does not announce a view that appears by its
 * `alert` role (`accessibilityLiveRegion` is Android only, https://reactnative.dev/docs/accessibility), so the
 * group's error line is read out as web's `role="alert"` is, the way the auth screen says its alert.
 */
export const useToolsNativeAlert = (text: string | undefined) => {
  useEffect(() => {
    if (text !== undefined) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
};
