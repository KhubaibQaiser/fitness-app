import { useState } from 'react';
import { useReducedMotion } from '@gymos/ui';
import { useAccountLook } from './use-account-look.native';

/**
 * Native: the error line's look, motion setting and words. The last sentence stays while the line folds shut,
 * so it closes with its words instead of collapsing empty (Account 7.3).
 */
export const useAccountErrorLine = (text: string | undefined) => {
  const [last, setLast] = useState(text ?? '');
  // Adjusting state while rendering, as React's docs show for a changed prop.
  if (text && text !== last) setLast(text);
  return {
    s: useAccountLook(),
    reduced: useReducedMotion(),
    open: Boolean(text),
    words: text ?? last,
  };
};
