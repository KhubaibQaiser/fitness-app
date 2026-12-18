import { useTheme } from 'tamagui';

/** The pad's paper and ink from the current theme (`bg.field`, `fg.primary`), for the app's phone surface. */
export const useSignatureColours = (): { paper: string; ink: string } => {
  const theme = useTheme();
  const read = (key: 'bgField' | 'fgPrimary') => {
    const value: unknown = theme[key]?.val;
    if (typeof value !== 'string') throw new Error(`SignaturePad: the theme has no ${key}`);
    return value;
  };
  return { paper: read('bgField'), ink: read('fgPrimary') };
};
