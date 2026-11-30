import type { ReactNode } from 'react';
import { Text, YStack } from 'tamagui';

export const FormSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <YStack gap="3" width="100%" aria-label={title}>
    <Text
      fontFamily="heading"
      fontWeight="600"
      fontSize={11}
      textTransform="uppercase"
      letterSpacing="1.4px"
      color="textMuted"
    >
      {title}
    </Text>
    {children}
  </YStack>
);
