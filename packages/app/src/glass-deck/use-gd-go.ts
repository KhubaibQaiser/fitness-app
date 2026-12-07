'use client';

import { GD_LIGHT_SWEEP, gdGoState, useGlassDeckMode, useReducedMotion } from '@gymos/ui';
import type { GdButtonForm } from './gd-go-types';

/** What the waiting primary draws (9.14): its phase's state, the words on show, the band's two colours and the motion setting. */
export const useGdGo = (label: string, form: GdButtonForm) => {
  const reduced = useReducedMotion();
  const state = gdGoState(form.phase, reduced);
  return {
    state,
    reduced,
    // The words stay the waiting ones while the label fades out on success.
    words: form.phase === 'idle' ? label : form.waitingLabel,
    sweep: GD_LIGHT_SWEEP[useGlassDeckMode()],
  };
};
