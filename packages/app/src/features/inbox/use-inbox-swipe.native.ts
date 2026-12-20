import { useRef } from 'react';

type Pointer = {
  nativeEvent: { pointerType: string; pointerId: number; clientX: number; clientY: number };
  target: unknown;
};

/**
 * Native: the row swipe arrives with I4 (Gesture Handler's `Pan`, not pointer events). Until then the hook keeps
 * the web hook's shape and never pulls. Web: `use-inbox-swipe.ts`.
 */
// ponytail: I4 replaces this with the `Pan` gesture and an animated pull, and the web hook's shape follows.
export const useInboxSwipe = (_swipe: {
  enabled: boolean;
  reduced: boolean;
  onMark: () => void;
  onStart: () => void;
}) => {
  const moving = useRef<HTMLElement | null>(null);
  const seat = useRef<HTMLElement | null>(null);
  const none = (_e: Pointer): void => undefined;
  return {
    pull: 0,
    seat: { opacity: 0, scale: 1, armed: false, ref: seat },
    moving,
    style: { transform: 'none', transition: 'none', touchAction: 'pan-y' },
    handlers: {
      onPointerDown: none,
      onPointerMove: none,
      onPointerUp: (): void => undefined,
      onPointerCancel: (): void => undefined,
    },
  };
};
