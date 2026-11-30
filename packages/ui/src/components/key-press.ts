import { Platform } from 'react-native';

const WEB = Platform.OS === 'web';

type KeyEvent = {
  key: string;
  target: EventTarget | null;
  currentTarget: EventTarget | null;
  preventDefault: () => void;
};

/** Buttons, switches, checkboxes and menu items take Enter and Space; links take Enter, as a real link does. */
export const BUTTON_KEYS = ['Enter', ' '] as const;
export const LINK_KEYS = ['Enter'] as const;

/**
 * Web only: Tamagui 3 wires `onPress` to click and nothing else, so an element that plays a button, switch,
 * checkbox, menu item or link gets its keys here (WCAG 2.1.1). A key aimed at a control nested inside is left
 * to that control. Native gets nothing: VoiceOver and TalkBack activate through `onPress` already.
 */
export const pressKeys = (onPress: () => void, keys: readonly string[] = BUTTON_KEYS) =>
  WEB
    ? {
        onKeyDown: (e: KeyEvent) => {
          if (e.target !== e.currentTarget || !keys.includes(e.key)) return;
          // Space would also scroll the page.
          e.preventDefault();
          onPress();
        },
      }
    : {};

const STEP: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/**
 * Web only, the ARIA radio group pattern: the checked radio (the first when none is) is the group's one tab
 * stop; the arrows move the check and the focus to the next or previous radio, wrapping, with left and right
 * swapped in right to left; Space and Enter check the focused radio.
 */
export const radioKeys = (
  index: number,
  checkedIndex: number,
  count: number,
  check: (index: number) => void,
) =>
  WEB
    ? {
        tabIndex: index === Math.max(checkedIndex, 0) ? 0 : -1,
        onKeyDown: (e: KeyEvent) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            check(index);
            return;
          }
          const step = STEP[e.key];
          if (step === undefined || !(e.currentTarget instanceof HTMLElement)) return;
          e.preventDefault();
          const rtl =
            (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
            getComputedStyle(e.currentTarget).direction === 'rtl';
          const next = (index + (rtl ? -step : step) + count) % count;
          check(next);
          e.currentTarget.parentElement
            ?.querySelectorAll<HTMLElement>(':scope > [role="radio"]')
            [next]?.focus();
        },
      }
    : {};
