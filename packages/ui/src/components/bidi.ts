import { I18nManager, Platform } from 'react-native';

/** U+2066 LEFT-TO-RIGHT ISOLATE … U+2069 POP DIRECTIONAL ISOLATE (O66). */
export const LRI = '⁦';
export const PDI = '⁩';

/** A Latin number-and-unit run for a native string, so right to left reads "1,500 kcal", not "kcal 1,500". */
export const ltrIsolate = (run: string) => `${LRI}${run}${PDI}`;

/** Whether the layout runs right to left: the document's direction on web, the system's on native. */
export const isRtl = () =>
  Platform.OS === 'web'
    ? typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
    : I18nManager.isRTL;
