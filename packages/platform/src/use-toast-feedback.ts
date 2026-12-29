'use client';

import { useEffect, useRef } from 'react';
import {
  canPlayTone,
  mostSerious,
  playToastTone,
  restToastTone,
  vibrateToast,
  wakeToastTone,
  type ToastFeedbackKind,
} from './toast-feedback';
import { useToastSounds, useToastVibration } from './toast-feedback-store';

export const useToastFeedback = () => {
  const vibration = useToastVibration();
  const sounds = useToastSounds();
  const arrived = useRef<ToastFeedbackKind[]>([]);

  useEffect(
    function syncToastToneWithSoundPreference() {
      if (!sounds || !canPlayTone()) return undefined;
      const wake = () => void wakeToastTone();
      document.addEventListener('click', wake, true);
      document.addEventListener('keydown', wake, true);
      return () => {
        document.removeEventListener('click', wake, true);
        document.removeEventListener('keydown', wake, true);
        void restToastTone();
      };
    },
    [sounds],
  );

  const answer = () => {
    const kind = mostSerious(arrived.current);
    arrived.current = [];
    if (kind === undefined) return;
    if (vibration && kind === 'error') vibrateToast();
    if (sounds) playToastTone(kind);
  };

  return (kind: ToastFeedbackKind) => {
    if (arrived.current.length === 0) queueMicrotask(answer);
    arrived.current.push(kind);
  };
};
