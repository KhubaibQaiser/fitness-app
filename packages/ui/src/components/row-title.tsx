import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

export const RowTitle = styled(Text, {
  name: 'RowTitle',
  ...TYPE_ROLE_STYLES.body,
  color: 'fgPrimary',
  numberOfLines: 1,
});
