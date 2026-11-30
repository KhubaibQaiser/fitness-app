import { styled, Text, XStack } from 'tamagui';
import { ROW_CONTROL_BORDER } from './row-styles';
import { TYPE_ROLE_STYLES } from './typography';

/** The filter and checkbox chips' face: 44 px tall, full radius, the control border, transparent at rest (O66). */
export const ChipFace = styled(XStack, {
  name: 'Chip',
  alignItems: 'center',
  gap: 6,
  minHeight: 44,
  paddingHorizontal: 14,
  borderWidth: 1,
  borderRadius: 999,
  cursor: 'pointer',
  outlineWidth: 'focus-visible:2px',
  outlineColor: 'focus-visible:focusRing',
  outlineStyle: 'focus-visible:solid',
  outlineOffset: 'focus-visible:2px',
  variants: {
    on: {
      // Selected: the brand fill, its border and on-colour, a check and a 600 label; never colour alone.
      true: { backgroundColor: 'actionBg hover:actionBgHover', borderColor: 'actionBorder' },
      false: { borderColor: ROW_CONTROL_BORDER },
    },
  } as const,
});

export const ChipLabel = styled(Text, {
  name: 'ChipLabel',
  ...TYPE_ROLE_STYLES.label,
  variants: {
    on: {
      true: { color: 'actionFg', fontWeight: '600' },
      false: { color: 'fgPrimary', fontWeight: '500' },
    },
  } as const,
});
