import { styled, Text, XStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/**
 * Controls on a hovered or pressed row take `border.controlStrong`, since the state layer takes `border.control`
 * under 3:1 (F5's kit-wide rule, O66). A pressable row carries Tamagui's group class without the `group` prop:
 * the controls' `group-hover/row:` CSS still matches on web, but nothing subscribes, so rows stay static (the
 * owner's option B). Native draws no row-hover border.
 * ponytail: `t_group_<name>` is Tamagui's internal class; the web kit test pins it, so an upgrade that renames
 * it fails CI instead of silently dropping the border.
 */
export const ROW_GROUP_CLASS = 't_group_row';
export const ROW_CONTROL_BORDER =
  'borderControl group-hover/row:borderControlStrong group-press/row:borderControlStrong';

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

export const RowCaption = styled(Text, {
  name: 'RowCaption',
  ...TYPE_ROLE_STYLES.caption,
  color: 'fgSecondary',
  numberOfLines: 1,
});
