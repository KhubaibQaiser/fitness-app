import { useImperativeHandle, useRef, type ForwardedRef } from 'react';
import type { TamaguiElement } from 'tamagui';
import type { FormFieldHandle } from './form-field-handle';

/** The input node a field forwards `focus()` to (the focus chain and the "Fix 1 field" link use it). */
export const useFieldFocusHandle = (ref: ForwardedRef<FormFieldHandle>) => {
  const inputRef = useRef<TamaguiElement | null>(null);
  useImperativeHandle(ref, () => ({
    focus: () => {
      const node = inputRef.current;
      if (node && 'focus' in node && typeof node.focus === 'function') node.focus();
    },
  }));
  return inputRef;
};
