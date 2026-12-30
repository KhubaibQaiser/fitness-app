'use client';

import { Alert, Linking, type GestureResponderEvent } from 'react-native';
import { useLink } from 'solito/link';

// Scheme (solito's absolute-URL check, https://tools.ietf.org/html/rfc3986#section-3.1) and host.
const ABSOLUTE_URL = /^[a-zA-Z][a-zA-Z\d+\-.]*?:(\/\/[^/?#]*)?/;

const openExternal = async (href: string) => {
  try {
    await Linking.openURL(href);
  } catch (cause) {
    // Scheme, host and error name/code only: the path, and OS messages that echo it in any
    // encoding, can carry a client's phone number (wa.me/<number>).
    const target = ABSOLUTE_URL.exec(href)?.[0] ?? 'unknown';
    const code = typeof cause === 'object' && cause !== null && 'code' in cause ? cause.code : null;
    console.warn('[link.openExternal] could not open the link', {
      operation: 'link.openExternal',
      target,
      cause: cause instanceof Error ? cause.name : typeof cause,
      ...(typeof code === 'string' || typeof code === 'number' ? { code } : {}),
    });
    Alert.alert("Couldn't open the link", 'No app on this device can open it.');
  }
};

export const useNativeLink = (href: string) => {
  const navigate = useLink({ href }).onPress;
  return (event?: GestureResponderEvent): void => {
    if (ABSOLUTE_URL.test(href)) void openExternal(href);
    else navigate(event);
  };
};
