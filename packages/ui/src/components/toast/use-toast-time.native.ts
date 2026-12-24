import type { ToastT } from '@tamagui/toast';
import { useEffect, useRef } from 'react';
import { createDismissTimer } from '../../motion/dismiss-timer';
import { toastDuration } from '../toast-layout';

export const useToastTime = (item: ToastT, onDone: () => void) => {
  const timer = useRef<ReturnType<typeof createDismissTimer>>(null);
  const live = useRef(onDone);
  live.current = onDone;

  const start = () => {
    timer.current?.cancel();
    timer.current = createDismissTimer(item.duration ?? toastDuration(false), () => live.current());
  };

  useEffect(() => {
    start();
    return () => timer.current?.cancel();
  }, []);

  return {
    onTouchStart: () => timer.current?.pause(),
    onTouchEnd: () => timer.current?.resume(),
    onTouchCancel: start,
  };
};
