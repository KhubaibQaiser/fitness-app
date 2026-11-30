import { useEffect, useRef } from 'react';
import type { TamaguiElement } from '@gymos/ui';

/**
 * Never disabled (O66): Continue with no signature shows the fix and moves focus to the pad. The ref goes
 * on the kit's SignaturePad. `attempt` is the step's errors object, new on every Continue, so focus moves
 * on each press, not only when the message first appears (non-blocking 7). Phones: `.native.ts`.
 */
export const useFocusOnError = (error: string | undefined, attempt: object) => {
  const ref = useRef<TamaguiElement | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (error && node && 'focus' in node && typeof node.focus === 'function') node.focus();
  }, [error, attempt]);
  return ref;
};
