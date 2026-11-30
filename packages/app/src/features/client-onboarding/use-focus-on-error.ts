import { useEffect, useRef } from 'react';
import type { TamaguiElement } from '@gymos/ui';

/**
 * Never disabled (O66): Continue with no signature shows the fix and moves focus to the pad. The ref goes on
 * the kit's SignaturePad; focus moves each time the error appears.
 */
export const useFocusOnError = (error: string | undefined) => {
  const ref = useRef<TamaguiElement | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (error && node && 'focus' in node && typeof node.focus === 'function') node.focus();
  }, [error]);
  return ref;
};
