import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

export const RowCaption = styled(Text, {
  name: 'RowCaption',
  ...TYPE_ROLE_STYLES.caption,
  color: 'fgSecondary',
  numberOfLines: 1,
});
