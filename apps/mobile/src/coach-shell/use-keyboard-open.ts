import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Whether the soft keyboard is open. iOS says so before the keyboard moves (`keyboardWill*`), so the dock leaves
 * with it, not after it.
 */
export const useKeyboardOpen = (): boolean => {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
};
