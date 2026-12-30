import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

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
