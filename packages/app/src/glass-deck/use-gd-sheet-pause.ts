'use client';

import { useLayoutEffect, type RefObject } from 'react';
import { GD_SHEET } from '@gymos/ui';

export const useGdSheetPause = (box: RefObject<unknown>, isAsking: boolean) => {
  useLayoutEffect(
    function pauseInitialQuestionActivation() {
      const el = box.current;
      if (!isAsking || !(el instanceof HTMLElement)) return undefined;
      const readyAt = performance.now() + GD_SHEET.questionPauseMs;
      let pointerAt: number | undefined;
      let keyAt: number | undefined;
      const onPointerDown = (e: PointerEvent) => {
        if (e.isPrimary) pointerAt = e.timeStamp;
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) keyAt = e.timeStamp;
      };
      const onFocusOut = () => {
        keyAt = undefined;
      };
      const onClick = (e: MouseEvent) => {
        const startedAt = (e.detail === 0 ? keyAt : pointerAt) ?? e.timeStamp;
        pointerAt = undefined;
        keyAt = undefined;
        if (startedAt >= readyAt) return;
        e.preventDefault();
        e.stopPropagation();
      };
      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('keydown', onKeyDown);
      el.addEventListener('focusout', onFocusOut);
      el.addEventListener('click', onClick);
      return () => {
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('keydown', onKeyDown);
        el.removeEventListener('focusout', onFocusOut);
        el.removeEventListener('click', onClick);
      };
    },
    [box, isAsking],
  );
};
