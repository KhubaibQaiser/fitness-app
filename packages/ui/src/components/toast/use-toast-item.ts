import type { ToastT } from '@tamagui/toast';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import { createDismissTimer } from '../../motion/dismiss-timer';
import { useReducedMotion } from '../../motion/use-reduced-motion';
import { toastStay } from './toast-content';
import { noteToastFocus, passToastFocus } from './toast-focus-web';
import { attachToastGrip } from './toast-grip-web';
import { toastDuration, toastVariant, type ToastVariant } from './toast-layout';
import { arriveToast, leaveToast, settleToast, toastLift } from './toast-motion-web';

export const useToastItem = (
  item: ToastT,
  onGone: () => void,
  onArrive?: (kind: ToastVariant) => void,
) => {
  const reduced = useReducedMotion();
  const frameRef = useRef<TamaguiElement>(null);
  const gripRef = useRef<TamaguiElement>(null);
  const lift = useRef<number | null>(null);
  const isLeaving = useRef(false);
  const isTold = useRef(false);
  const timer = useRef<ReturnType<typeof createDismissTimer>>(null);
  const stay = toastStay(item);
  const live = useRef({ onGone, reduced, onLeave: stay?.onLeave });
  useLayoutEffect(
    function syncToastLeaveInputs() {
      live.current = { onGone, reduced, onLeave: stay?.onLeave };
    },
    [onGone, reduced, stay?.onLeave],
  );

  const goWith = (move: () => Promise<void>) => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    if (frameRef.current instanceof HTMLElement) passToastFocus(frameRef.current);
    timer.current?.cancel();
    live.current.onLeave?.();
    void move().then(() => live.current.onGone());
  };
  const leave = () => {
    const frame = frameRef.current;
    if (frame instanceof HTMLElement) goWith(() => leaveToast(frame, live.current));
  };

  useLayoutEffect(function animateToastArrival() {
    if (frameRef.current instanceof HTMLElement) arriveToast(frameRef.current, live.current);
  }, []);

  useLayoutEffect(function settleToastPosition() {
    if (!(frameRef.current instanceof HTMLElement)) return;
    const next = toastLift(frameRef.current);
    if (next !== null && lift.current !== null && next !== lift.current)
      settleToast(frameRef.current, next - lift.current, live.current);
    lift.current = next;
  });

  useEffect(function notifyToastArrival() {
    if (isTold.current) return;
    isTold.current = true;
    onArrive?.(toastVariant(item.type));
  }, []);

  useEffect(function startToastDismissTimer() {
    if (stay !== undefined) return undefined;
    timer.current = createDismissTimer(item.duration ?? toastDuration(false), leave);
    return () => timer.current?.cancel();
  }, []);

  useEffect(function attachToastGripListeners() {
    const frame = frameRef.current;
    if (!(frame instanceof HTMLElement && gripRef.current instanceof HTMLElement)) return undefined;
    return attachToastGrip(gripRef.current, {
      onFocusFrom: (from) => noteToastFocus(frame, from),
      isReduced: () => live.current.reduced,
      onHold: () => timer.current?.pause(),
      onRelease: () => {
        if (!isLeaving.current) timer.current?.resume();
      },
      onFly: goWith,
      onEscape: leave,
    });
  }, []);

  useEffect(
    function animateDeletedToastExit() {
      if (item.delete === true) leave();
    },
    [item.delete],
  );

  return { frameRef, gripRef, leave };
};
