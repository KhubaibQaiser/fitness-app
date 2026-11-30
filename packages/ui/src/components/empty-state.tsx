import type { ReactNode } from 'react';
import { Text, XStack, YStack } from 'tamagui';
import { Muted, TYPE_ROLE_STYLES } from './typography';

/**
 * Empty: F8's illustration in its slot (96 px, 64 px compact; hidden from assistive technology), a heading,
 * a hint and the actions. `icon` is the slot's name before F8.
 */
export const EmptyState = ({
  title,
  hint,
  action,
  icon,
  compact = false,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) => (
  <YStack
    alignItems="center"
    gap={compact ? 8 : 10}
    paddingVertical={compact ? 8 : 24}
    paddingHorizontal={compact ? 4 : 12}
  >
    {icon ? (
      <YStack
        aria-hidden
        width={compact ? 64 : 96}
        height={compact ? 64 : 96}
        alignItems="center"
        justifyContent="center"
      >
        {icon}
      </YStack>
    ) : null}
    <Text
      role="heading"
      aria-level={2}
      {...TYPE_ROLE_STYLES.headline}
      color="fgPrimary"
      textAlign="center"
    >
      {title}
    </Text>
    {hint ? (
      <Muted textAlign="center" maxWidth={320}>
        {hint}
      </Muted>
    ) : null}
    {action ? (
      <XStack flexWrap="wrap" gap={16} alignItems="center" justifyContent="center" marginTop={6}>
        {action}
      </XStack>
    ) : null}
  </YStack>
);
