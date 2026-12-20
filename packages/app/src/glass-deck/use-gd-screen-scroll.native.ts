import { useSafeAreaInsets } from '@gymos/platform';
import { GD_SCREEN_SCROLL_GUTTER } from './gd-screen-scroll-web-css';
import type { GdScreenScrollFoot } from './gd-screen-scroll.native';
import { useGdKeyboardHeight } from './use-gd-keyboard-height.native';

/** Above the bottom safe area: web's `dock` and `bar` feet on the phone (`gd-screen-scroll-web-css.ts`, shared 9.33). */
const FOOT = { dock: 96, bar: 12 } as const;

/** Above the soft keyboard's top while it is open (O409 Q8). */
const ABOVE_KEYBOARD = 8;

/**
 * Native: the screen scroller's edges (shared 9.33, 9.43). Its content ends clear of the dock (safe area + 96) or
 * of a pinned bar (safe area + 12), as web's. While the keyboard is open the dock goes away (O409 Q8): a `dock`
 * scroller takes React Native's `automaticallyAdjustKeyboardInsets` (iOS), which insets it by the part of it the
 * keyboard covers and scrolls the focused field above the keyboard, in the keyboard's own animation
 * (https://reactnative.dev/docs/scrollview#automaticallyadjustkeyboardinsets-ios), and its padding drops to 8, so
 * the content ends 8 above the keyboard (the keyboard's height plus 8). A `bar` foot does neither: the screen must
 * put the scroller and its bar together in a `KeyboardAvoidingView` (as `form-keyboard-root.native.tsx` does),
 * which lifts both.
 */
export const useGdScreenScroll = (foot: GdScreenScrollFoot, wide: boolean) => {
  const { bottom } = useSafeAreaInsets();
  const keyboardOpen = useGdKeyboardHeight() > 0;
  // `none` sets no bottom space, as web's CSS sets none, so the screen's own bottom padding stands (the 404).
  const end =
    foot === 'none'
      ? {}
      : { paddingBottom: foot === 'dock' && keyboardOpen ? ABOVE_KEYBOARD : bottom + FOOT[foot] };
  const G = GD_SCREEN_SCROLL_GUTTER;
  return {
    adjustKeyboard: foot === 'dock',
    style: wide ? { marginHorizontal: -G } : undefined,
    content: wide ? { ...end, paddingHorizontal: G } : end,
  };
};
