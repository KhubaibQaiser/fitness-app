import { useEffect, useRef } from 'react';
import type { TamaguiElement } from 'tamagui';

export const useFocusInPart = (isShown: boolean) => {
  const place = useRef<TamaguiElement | null>(null);
  useEffect(
    function restorePartFocusWhenHidden() {
      const el = place.current;
      if (isShown || !(el instanceof HTMLElement) || !el.contains(document.activeElement)) return;
      el.focus({ preventScroll: true });
    },
    [isShown],
  );
  return place;
};
