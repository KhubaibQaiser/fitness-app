import { gdPressTransition } from '../../glass-deck/gd-press';
import { gdSpringEasing } from '../../glass-deck/gd-spring-curve';
import { TOAST_MOTION, toastDragOpacity, toastFlyTo } from '../toast-layout';
import { flyToast } from './toast-motion-web';

type Hold = 'mouse' | 'focus' | 'drag' | 'press' | 'hidden';

type GripHandlers = {
  isReduced: () => boolean;
  onHold: () => void;
  onRelease: () => void;
  onFocusFrom: (from: EventTarget | null) => void;
  onFly: (move: () => Promise<void>) => void;
  onEscape: () => void;
};

const isButton = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('[role="button"],button') !== null;

export const attachToastGrip = (grip: HTMLElement, on: GripHandlers): (() => void) => {
  const holds = new Set<Hold>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let drag: { pointerId: number; x0: number; dx: number } | null = null;

  const rest = () => {
    if (drag !== null) return;
    const reduced = on.isReduced();
    const isLifted = holds.size > (holds.has('hidden') ? 1 : 0) && !reduced;
    grip.style.transition = gdPressTransition(false, reduced, gdSpringEasing('control'));
    grip.style.transform = isLifted ? `scale(${TOAST_MOTION.heldScale})` : '';
    grip.style.opacity = '';
  };
  const hold = (by: Hold) => {
    if (holds.size === 0) on.onHold();
    holds.add(by);
    rest();
  };
  const release = (by: Hold) => {
    if (!holds.delete(by)) return;
    if (holds.size === 0) on.onRelease();
    rest();
  };

  const follow = (dx: number) => {
    grip.style.transition = 'none';
    grip.style.transform = on.isReduced() ? '' : `translateX(${dx}px)`;
    grip.style.opacity = String(toastDragOpacity(dx));
  };
  const endDrag = (event: PointerEvent) => {
    if (drag?.pointerId !== event.pointerId) return;
    const { dx } = drag;
    drag = null;
    const to = toastFlyTo(dx, grip.offsetWidth);
    if (to === null) {
      release('drag');
      return;
    }
    on.onFly(() =>
      flyToast(grip, { dx, opacity: toastDragOpacity(dx) }, to, { reduced: on.isReduced() }),
    );
  };

  grip.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 || drag !== null) return;
      if (isButton(event.target)) {
        hold('press');
        return;
      }
      drag = { pointerId: event.pointerId, x0: event.clientX, dx: 0 };
      grip.setPointerCapture(event.pointerId);
      hold('drag');
    },
    { signal },
  );
  grip.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.pointerId !== event.pointerId) return;
      drag.dx = event.clientX - drag.x0;
      follow(drag.dx);
    },
    { signal },
  );
  grip.addEventListener('pointerup', endDrag, { signal });
  grip.addEventListener('pointercancel', endDrag, { signal });
  grip.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType === 'mouse') hold('mouse');
    },
    { signal },
  );
  grip.addEventListener('pointerleave', () => release('mouse'), { signal });
  grip.addEventListener(
    'focusin',
    (event) => {
      on.onFocusFrom(event.relatedTarget);
      if (event.target instanceof Element && event.target.matches(':focus-visible')) hold('focus');
    },
    { signal },
  );
  grip.addEventListener('focusout', () => release('focus'), { signal });
  grip.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      on.onEscape();
    },
    { signal },
  );
  const page = grip.ownerDocument;
  const endPress = () => release('press');
  page.addEventListener('pointerup', endPress, { capture: true, signal });
  page.addEventListener('pointercancel', endPress, { capture: true, signal });
  const followTab = () => {
    if (page.visibilityState === 'hidden') hold('hidden');
    else release('hidden');
  };
  page.addEventListener('visibilitychange', followTab, { signal });
  if (page.visibilityState === 'hidden') hold('hidden');
  return () => listeners.abort();
};
