import { styled, Text, XStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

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
      true: { cursor: 'pointer', backgroundColor: 'transparent hover:bgHover press:bgHover' },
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
