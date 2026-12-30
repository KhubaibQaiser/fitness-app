import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/** Page titles use the displayTitle role. */
export const Title = styled(Text, {
  name: 'Title',
  color: 'color',
  ...TYPE_ROLE_STYLES.displayTitle,
});
