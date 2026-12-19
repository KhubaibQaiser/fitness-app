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
 * of a pinned bar (safe area + 12), as web's; while the keyboard is open the dock goes away and a `dock` foot
 * becomes the keyboard's height plus 8 (O409 Q8). A `bar` foot stays: the screen's bar rides the keyboard itself.
 */
export const useGdScreenScroll = (foot: GdScreenScrollFoot, wide: boolean) => {
  const { bottom } = useSafeAreaInsets();
  const keyboard = useGdKeyboardHeight();
  const paddingBottom =
    foot === 'none'
      ? 0
      : foot === 'dock' && keyboard > 0
        ? keyboard + ABOVE_KEYBOARD
        : bottom + FOOT[foot];
  const G = GD_SCREEN_SCROLL_GUTTER;
  return {
    style: wide ? { marginHorizontal: -G } : undefined,
    content: wide ? { paddingBottom, paddingHorizontal: G } : { paddingBottom },
  };
};
