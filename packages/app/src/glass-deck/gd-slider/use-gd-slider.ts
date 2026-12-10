'use client';

import { useState, type KeyboardEvent } from 'react';
import { useReducedMotion } from '@gymos/ui';
import type { GdSliderProps } from './gd-slider';
import { gdSliderKey, gdSliderSpot } from './gd-slider-maths';

/** The slider's places along the rail, its classes, and its pointer and key handlers (shared 9.35). */
export const useGdSlider = ({
  min,
  max,
  value,
  fillFrom,
  keySteps,
  waiting = false,
  onChange,
}: Pick<
  GdSliderProps,
  'min' | 'max' | 'value' | 'fillFrom' | 'keySteps' | 'waiting' | 'onChange'
>) => {
  const [held, setHeld] = useState(false);
  const reduced = useReducedMotion();
  const v = gdSliderSpot(value, min, max);
  const from = gdSliderSpot(fillFrom, min, max);
  const spot = (n: number) => `${gdSliderSpot(n, min, max) * 100}%`;
  return {
    v,
    fill: { start: `${Math.min(v, from) * 100}%`, end: `${(1 - Math.max(v, from)) * 100}%` },
    spot,
    // A drag cuts; anything else (a choice, a key) glides.
    className: ['gd-sl', held ? null : 'glide', waiting ? 'off' : null, reduced ? 'rm' : null]
      .filter(Boolean)
      .join(' '),
    hold: () => setHeld(true),
    release: () => setHeld(false),
    onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => {
      if (keySteps === undefined) return;
      const next = gdSliderKey(e.key, value, min, max, keySteps);
      if (next === null) return;
      e.preventDefault();
      onChange(next);
    },
  };
};
