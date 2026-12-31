import type { ToastT } from '@tamagui/toast';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { AppState, type GestureResponderEvent } from 'react-native';
import { createDismissTimer } from '../../motion/dismiss-timer';
import { toastStay } from './toast-content';
import { TOAST_MOTION, toastDuration } from './toast-layout';

type Hold = 'touch' | 'away';

const isAway = (state: typeof AppState.currentState): boolean =>
  state === 'background' || state === 'inactive';

export const useToastTime = (item: ToastT, onDone: () => void) => {
  const timer = useRef<ReturnType<typeof createDismissTimer>>(null);
  const holds = useRef(new Set<Hold>());
  const touch = useRef({ y: 0, isDrag: false });
  const live = useRef(onDone);
  useLayoutEffect(
    function syncToastDismissCallback() {
      live.current = onDone;
    },
    [onDone],
  );

  const start = () => {
    timer.current?.cancel();
    if (toastStay(item) !== undefined) return;
    timer.current = createDismissTimer(item.duration ?? toastDuration(false), () => live.current());
    if (holds.current.size > 0) timer.current.pause();
  };
  const hold = (by: Hold) => {
    holds.current.add(by);
    timer.current?.pause();
  };
  const release = (by: Hold) => {
    holds.current.delete(by);
    if (holds.current.size === 0) timer.current?.resume();
  };

  useEffect(function syncToastDismissTimerWithAppState() {
    if (isAway(AppState.currentState)) holds.current.add('away');
    start();
    const app = AppState.addEventListener('change', (state) => {
      if (isAway(state)) hold('away');
      else release('away');
    });
    return () => {
      app.remove();
      timer.current?.cancel();
    };
  }, []);

  const endTouch = () => {
    if (touch.current.isDrag) start();
    release('touch');
  };

  return {
    onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
      touch.current = { y: nativeEvent.pageY, isDrag: false };
      hold('touch');
    },
    onTouchMove: ({ nativeEvent }: GestureResponderEvent) => {
      if (Math.abs(nativeEvent.pageY - touch.current.y) > TOAST_MOTION.dragFrom)
        touch.current.isDrag = true;
    },
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
  };
};
