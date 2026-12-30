import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

export const Body = styled(Text, { name: 'Body', color: 'color', ...TYPE_ROLE_STYLES.body });
