'use client';

import { useEffect } from 'react';
import {
  playToastTone,
  vibrateToast,
  wakeToastTone,
  type ToastFeedbackKind,
} from './toast-feedback';
import { useToastSounds, useToastVibration } from './toast-feedback-store';

export const useToastFeedback = () => {
  const vibration = useToastVibration();
  const sounds = useToastSounds();

  useEffect(() => {
    if (!sounds) return undefined;
    const wake = () => void wakeToastTone();
    document.addEventListener('click', wake, true);
    document.addEventListener('keydown', wake, true);
    return () => {
      document.removeEventListener('click', wake, true);
      document.removeEventListener('keydown', wake, true);
    };
  }, [sounds]);

  return (kind: ToastFeedbackKind) => {
    if (vibration && kind === 'error') vibrateToast();
    if (sounds) playToastTone(kind);
  };
};
