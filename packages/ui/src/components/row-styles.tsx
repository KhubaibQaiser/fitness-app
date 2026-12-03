import type { GestureResponderEvent } from 'react-native';
import { isWeb, styled, Text, XStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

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
        const row = e.currentTarget as unknown;
        let el = e.target as unknown as Element | null;
        for (; el && el !== row; el = el.parentElement) {
          if (el.matches(NESTED_CONTROL)) return;
        }
        if (el === row) onPress();
      }
    : onPress;

/**
 * Shared row frames, defined once so every row reuses the same static style definitions (O66 perf rule).
 * Hover and press take `bg.hover`, the state layer's value within a step, and the focus ring sits inset so a
 * list's clipping never cuts it.
 */
export const RowFrame = styled(XStack, {
  name: 'RowFrame',
  alignItems: 'center',
  gap: 12,
  width: '100%',
  backgroundColor: 'transparent',
  outlineWidth: 'focus-visible:2px',
  outlineColor: 'focus-visible:focusRing',
  outlineStyle: 'focus-visible:solid',
  outlineOffset: 'focus-visible:-2px',
  variants: {
    pressable: {
      true: {
        cursor: 'pointer',
        backgroundColor: 'transparent hover:bgHover press:bgHover',
      },
    },
  } as const,
});

export const RowTitle = styled(Text, {
  name: 'RowTitle',
  ...TYPE_ROLE_STYLES.body,
  color: 'fgPrimary',
  numberOfLines: 1,
});

/** The queue row's client name: the headline role, 16/22 at 600 (the kit sheet's and Today's `.q-name`). */
export const QueueRowTitle = styled(Text, {
  name: 'QueueRowTitle',
  ...TYPE_ROLE_STYLES.headline,
  color: 'fgPrimary',
  numberOfLines: 1,
});

export const RowCaption = styled(Text, {
  name: 'RowCaption',
  ...TYPE_ROLE_STYLES.caption,
  color: 'fgSecondary',
  numberOfLines: 1,
});
