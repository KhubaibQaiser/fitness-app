'use client';

import { gdGoState, gdGoWords, useGdColors, useReducedMotion } from '@gymos/ui';
import type { GdButtonForm } from '../../gd-go-types';

/** What the waiting primary draws (9.14): its phase's state, the words on show, the band's two colours and the motion setting. */
export const useGdGo = (label: string, form: GdButtonForm, hasArrow: boolean) => {
  const reduced = useReducedMotion();
  const state = gdGoState(form.phase, reduced);
  const { ls, ls0 } = useGdColors();
  return {
    state: hasArrow ? state : { ...state, labelShift: 0 },
    reduced,
    // The words stay the waiting ones while the label fades out on success.
    words: gdGoWords(label, form),
    sweep: { ls, ls0 },
  };
};
