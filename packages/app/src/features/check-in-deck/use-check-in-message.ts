'use client';

import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';

/** "Copied" stays this long before the label rolls back (design 7.9). */
const COPIED_MS = 1600;

/**
 * Copy and Open WhatsApp for the client message (5.17). A copy the browser refuses says so instead of
 * claiming it worked (14.3's swallowed failure, not copied); the words are open point 8's.
 */
export const useCheckInMessage = (
  text: string,
  phone: string | null,
  announce: (words: string) => void,
) => {
  const [copyLabel, setCopyLabel] = useState('Copy message');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(function cancelCopyLabelTimerOnUnmount() {
    return () => {
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);
  const show = (label: string) => {
    setCopyLabel(label);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopyLabel('Copy message'), COPIED_MS);
  };
  return {
    copyLabel,
    copy: () => {
      navigator.clipboard.writeText(text).then(
        () => {
          show('Copied');
          announce('Message copied.');
        },
        (error: unknown) => {
          console.error('[checkIn.message] copy failed', {
            operation: 'checkIn.copyMessage',
            error,
          });
          show("Couldn't copy");
          announce("Couldn't copy the message. Select it and copy it yourself.");
        },
      );
    },
    whatsApp: () => {
      const to = (phone ?? '').replace(/\D/g, '');
      Linking.openURL(`https://wa.me/${to}?text=${encodeURIComponent(text)}`).catch(
        (error: unknown) => {
          console.error('[checkIn.message] WhatsApp did not open', {
            operation: 'checkIn.whatsApp',
            error,
          });
          announce("WhatsApp didn't open. Copy the message instead.");
        },
      );
    },
  };
};
