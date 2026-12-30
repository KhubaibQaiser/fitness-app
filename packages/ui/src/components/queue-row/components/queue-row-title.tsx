import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from '../../typography';

/** The queue row's client name: the headline role, 16/22 at 600 (the kit sheet's and Today's `.q-name`). */
export const QueueRowTitle = styled(Text, {
  name: 'QueueRowTitle',
  ...TYPE_ROLE_STYLES.headline,
  color: 'fgPrimary',
  numberOfLines: 1,
});
