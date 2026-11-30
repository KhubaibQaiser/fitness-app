import { useEffect, useRef } from 'react';
import { I18nManager, type GestureResponderEvent } from 'react-native';
import { isWeb } from 'tamagui';
import { paceHaptic, stopAtFloor } from './pace-floor';
import { kcalToT, snapToTick, stepKcal, tFromClientX, tToKcal } from './pace-slider-math';
import type { KitHaptic } from './use-grams-stepper';

type TrackNode = {
  measureInWindow?: (cb: (x: number, y: number, width: number) => void) => void;
  getBoundingClientRect?: () => { left: number; width: number };
};

type Options = {
  min: number;
  max: number;
  value: number;
  onChange: (kcal: number) => void;
  ticks: readonly { value: number; label: string }[];
  floor: number | undefined;
  invert: boolean;
  onHaptic: ((event: KitHaptic) => void) | undefined;
};

const rtlOf = (node: unknown): boolean =>
  isWeb
    ? typeof Element !== 'undefined' &&
      node instanceof Element &&
      getComputedStyle(node).direction === 'rtl'
    : I18nManager.isRTL;

/**
 * Dragging (pointer on web, responder on phones) and keys. Every change stops at the floor (O66) and
 * earns its haptic. In RTL the track runs right to left, so pointer and arrow keys follow what is seen.
 */
export const usePaceSlider = (options: Options) => {
  const { min, max, value, invert, floor } = options;
  const trackRef = useRef<TrackNode | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const dragging = useRef(false);

  const commit = (raw: number) => {
    const o = latest.current;
    const { kcal } = stopAtFloor(snapToTick(raw, o.ticks, o.min, o.max), o.min, o.max, o.floor);
    const tick = paceHaptic(
      o.value,
      kcal,
      o.ticks.map((t) => t.value),
      o.floor,
    );
    if (tick !== null) o.onHaptic?.(tick);
    if (kcal !== o.value) o.onChange(kcal);
  };

  const fromX = (clientX: number) => {
    const node = trackRef.current;
    const apply = (left: number, width: number) => {
      const t = tFromClientX(clientX, left, width);
      const o = latest.current;
      commit(tToKcal(rtlOf(node) ? 1 - t : t, o.min, o.max, o.invert));
    };
    const rect = node?.getBoundingClientRect?.();
    if (rect) apply(rect.left, rect.width);
    else node?.measureInWindow?.((x, _y, width) => apply(x, width));
  };

  useEffect(() => {
    if (!isWeb) return undefined;
    const move = (event: PointerEvent) => {
      if (dragging.current) fromX(event.clientX);
    };
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  const step = (direction: 1 | -1, amount: number) => {
    const { lo, hi } = { lo: Math.min(min, max), hi: Math.max(min, max) };
    commit(stepKcal(value, lo, hi, invert, direction, amount));
  };

  return {
    t: kcalToT(value, min, max, invert),
    floorT: floor === undefined ? null : kcalToT(floor, min, max, invert),
    trackRef,
    handlers: {
      onPointerDown: (event: { clientX?: number; preventDefault?: () => void }) => {
        if (typeof event.clientX !== 'number') return;
        event.preventDefault?.();
        dragging.current = true;
        fromX(event.clientX);
      },
      onStartShouldSetResponder: () => !isWeb,
      onResponderGrant: (event: GestureResponderEvent) => fromX(event.nativeEvent.pageX),
      onResponderMove: (event: GestureResponderEvent) => fromX(event.nativeEvent.pageX),
      onKeyDown: (event: {
        key?: string;
        shiftKey?: boolean;
        preventDefault?: () => void;
        currentTarget?: unknown;
      }) => {
        const amount = event.shiftKey === true ? 100 : 25;
        const flip = rtlOf(event.currentTarget) ? -1 : 1;
        const moves: Record<string, 1 | -1> = {
          ArrowRight: flip === 1 ? 1 : -1,
          ArrowLeft: flip === 1 ? -1 : 1,
          ArrowUp: 1,
          ArrowDown: -1,
        };
        const direction = moves[event.key ?? ''];
        if (direction !== undefined) {
          event.preventDefault?.();
          step(direction, amount);
        } else if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault?.();
          commit(tToKcal(event.key === 'Home' ? 0 : 1, min, max, invert));
        }
      },
    },
  };
};
