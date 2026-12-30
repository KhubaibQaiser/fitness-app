import { useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { gdAnimate } from './gd-anim';
import { GD_LIST, gdRowPressLook, type GdListLayout } from './gd-list-logic';
import { cssBezier, GD_BEZIER } from './gd-motion';
import { gdPressTransition } from './gd-press';
import { gdSpringEasing } from './gd-spring-curve';

/**
 * Web row behaviour (9.16): the press to .98 (a touch waits 70 ms so a scroll that starts on a row does not
 * flash it; the release cancels it), the desktop hover (not on the selected row), and the 240 ms fade from .3
 * when a waiting row's page lands (`arrive`). Spread `pressableProps` on the row's Pressable and `style` on
 * the element inside it; `ref` goes on that element.
 */
export const useGdRow = <RowElement extends HTMLElement = HTMLElement>(
  layout: GdListLayout,
  selected: boolean,
  arrive: boolean,
) => {
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<RowElement>(null);
  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(function clearPendingPressOnUnmount() {
    return stop;
  }, []);
  useEffect(
    function animateArrivingRow() {
      const el = ref.current;
      if (!arrive || el === null) return;
      void gdAnimate(
        el,
        [{ opacity: GD_LIST.waiting.fadeFrom }, { opacity: 1 }],
        {
          dur: GD_LIST.waiting.fadeMs,
          ease: cssBezier(GD_BEZIER.scriptOut),
          fill: 'backwards',
        },
        { reduced },
      );
    },
    [arrive, reduced],
  );
  const look = gdRowPressLook(pressed, reduced);
  const onPressIn = (e: GestureResponderEvent) => {
    stop();
    // Only a finger waits; a mouse press shows at once.
    if ('pointerType' in e.nativeEvent && e.nativeEvent.pointerType === 'touch')
      timer.current = setTimeout(() => setPressed(true), GD_LIST.touchPressDelayMs);
    else setPressed(true);
  };
  const onPressOut = () => {
    stop();
    setPressed(false);
  };
  return {
    ref,
    pressableProps: {
      onPressIn,
      onPressOut,
      onHoverIn: () => setHovered(true),
      onHoverOut: () => setHovered(false),
    },
    style: {
      transform: look.scale === 1 ? 'none' : `scale(${look.scale})`,
      opacity: look.opacity,
      transition: gdPressTransition(pressed, reduced, gdSpringEasing('control')),
    },
    hovered: hovered && layout === 'desktop' && !selected,
  };
};
