import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/** Secondary lines use the caption role in the muted colour. */
export const Muted = styled(Text, {
  name: 'Muted',
  color: 'textMuted',
  ...TYPE_ROLE_STYLES.caption,
});
