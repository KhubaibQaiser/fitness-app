import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Native: the height the soft keyboard covers, 0 while it is closed. iOS sends `keyboardWill*` before the keyboard
 * moves (https://reactnative.dev/docs/keyboard), so a screen's padding changes with it, as the dock leaves with it
 * (`apps/mobile/src/coach-shell/use-keyboard-open.ts`).
 */
export const useGdKeyboardHeight = (): number => {
  const [height, setHeight] = useState(() => Keyboard.metrics()?.height ?? 0);
  useEffect(function measureNativeKeyboardHeight() {
    const shown = Keyboard.addListener('keyboardWillShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hidden = Keyboard.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
};
