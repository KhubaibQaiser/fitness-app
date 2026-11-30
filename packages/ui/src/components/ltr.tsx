import { createElement } from 'react';
import { Platform } from 'react-native';
import { ltrIsolate } from './bidi';

/**
 * A Latin number-and-unit run inside text, isolated left to right (O66): `<bdi dir="ltr">` on web and
 * U+2066 … U+2069 on native, so right to left reads "1,500 kcal", not "kcal 1,500".
 */
export const Ltr = ({ children }: { children: string }) =>
  Platform.OS === 'web' ? createElement('bdi', { dir: 'ltr' }, children) : ltrIsolate(children);
