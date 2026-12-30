import { styled, Text } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

export const SectionTitle = styled(Text, {
  name: 'SectionTitle',
  color: 'textMuted',
  ...TYPE_ROLE_STYLES.label,
  textTransform: 'uppercase',
  letterSpacing: '1.4px',
  marginTop: '1',
});
