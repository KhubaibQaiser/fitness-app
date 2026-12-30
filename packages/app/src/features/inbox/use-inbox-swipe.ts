'use client';

import { useEffect, useRef, useState } from 'react';
import { cssBezier, GD_BEZIER, GD_MS, gdSpringEasing } from '@gymos/ui';
import { inboxSwipePull, inboxSwipeSeat, inboxSwipeStart } from './inbox-motion';

type Pointer = {
  nativeEvent: { pointerType: string; pointerId: number; clientX: number; clientY: number };
  target: unknown;
};

const MARK = '[aria-label^="Mark as read"]';

/**
 * Web: swipe left to mark one notice read (shared 9.28, design.md 5.7, 7.7), under a finger or a pen only. The
 * row follows after an 8 px dead zone, a third as fast past 96; armed at 72; on release it returns over 440 ms
 * on the card spring and, armed, the notice is marked. Reduced motion: the return is a cut. `onStart` cancels
 * the row's press and blocks the tap that follows.
 */
export const useInboxSwipe = ({
  enabled,
  reduced,
  onMark,
  onStart,
}: {
  enabled: boolean;
  reduced: boolean;
  onMark: () => void;
  onStart: () => void;
}) => {
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const moving = useRef<HTMLElement | null>(null);
  const seat = useRef<HTMLElement | null>(null);
  const start = useRef<{ x: number; y: number; id: number; swiping: boolean } | null>(null);
  const { armed, opacity, scale } = inboxSwipeSeat(pull);

  // The seat pops as it arms (1.16 at 35% over 420 ms on the control spring curve); no pop under reduced motion.
  const wasArmed = useRef(false);
  useEffect(
    function animateSwipeSeatOnArming() {
      if (armed && !wasArmed.current && !reduced)
        seat.current?.animate([{ scale: 1 }, { scale: 1.16, offset: 0.35 }, { scale: 1 }], {
          duration: GD_MS.release,
          easing: gdSpringEasing('control'),
        });
      wasArmed.current = armed;
    },
    [armed, reduced],
  );

  const end = (mark: boolean) => {
    const s = start.current;
    start.current = null;
    if (!s?.swiping) return;
    onStart();
    setDragging(false);
    setPull(0);
    if (mark) onMark();
  };

  return {
    pull,
    seat: { opacity, scale, armed, ref: seat },
    moving,
    style: {
      transform: pull === 0 ? 'none' : `translateX(${-pull}px)`,
      transition:
        dragging || reduced ? 'none' : `transform ${GD_MS.card}ms ${cssBezier(GD_BEZIER.card)}`,
      touchAction: 'pan-y',
    },
    handlers: {
      onPointerDown: (e: Pointer) => {
        const { pointerType, pointerId, clientX, clientY } = e.nativeEvent;
        if (!enabled || pointerType === 'mouse') return;
        if (e.target instanceof Element && e.target.closest(MARK) !== null) return;
        start.current = { x: clientX, y: clientY, id: pointerId, swiping: false };
      },
      onPointerMove: (e: Pointer) => {
        const s = start.current;
        if (s?.id !== e.nativeEvent.pointerId) return;
        const dx = e.nativeEvent.clientX - s.x;
        if (!s.swiping) {
          const decided = inboxSwipeStart(dx, e.nativeEvent.clientY - s.y);
          if (decided === 'scroll') start.current = null;
          if (decided !== 'swipe') return;
          s.swiping = true;
          moving.current?.setPointerCapture(s.id);
          setDragging(true);
          onStart();
        }
        setPull(inboxSwipePull(dx));
      },
      onPointerUp: () => end(inboxSwipeSeat(pull).armed),
      onPointerCancel: () => end(false),
    },
  };
};
