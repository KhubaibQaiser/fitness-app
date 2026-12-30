import type { GestureResponderEvent } from 'react-native';
import { isWeb } from 'tamagui';

/**
 * Controls on a hovered or pressed row take `border.controlStrong`, since the state layer takes `border.control`
 * under 3:1 (F5's kit-wide rule, O66). A pressable row carries Tamagui's group class without the `group` prop:
 * the controls' `group-hover/row:` CSS still matches on web, but nothing subscribes, so rows stay static (the
 * owner's option B). Native draws no row-hover border, so its controls carry no group clause to listen for.
 * ponytail: `t_group_<name>` is Tamagui's internal class; the web kit test pins it, so an upgrade that renames
 * it fails CI instead of silently dropping the border.
 */
export const ROW_GROUP_CLASS = 't_group_row';
export const ROW_CONTROL_BORDER = isWeb
  ? 'borderControl group-hover/row:borderControlStrong group-press/row:borderControlStrong'
  : 'borderControl';

const NESTED_CONTROL =
  'a, button, input, select, textarea, label, summary, [tabindex], [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="switch"], [role="checkbox"], [role="menuitem"], [role="option"], [role="tab"], [role="radio"], [role="slider"]';

/**
 * A pressable row's own press. Web: a click bubbles, so a click on a control inside the row, or Enter on a real
 * button there (which the browser turns into a click), is left to that control; a click anywhere else in the
 * row opens it (N5). A click that React bubbles in from a portal (a menu, sheet or dialog opened from the row)
 * never reaches the row in the DOM, so it doesn't open the row either. Native presses already go to the
 * innermost pressable.
 */
export const rowPress = (onPress: () => void) =>
  isWeb
    ? (e: GestureResponderEvent) => {
        const row: unknown = e.currentTarget;
        let el: unknown = e.target;
        for (; el instanceof Element && el !== row; el = el.parentElement) {
          if (el.matches(NESTED_CONTROL)) return;
        }
        if (el === row) onPress();
      }
    : onPress;
