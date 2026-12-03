import type { ReactNode } from 'react';
import { isWeb, Text, XStack, YStack } from 'tamagui';
import { TYPE_ROLE_STYLES } from './typography';

/**
 * Empty: F8's illustration in its slot (96 px, 64 px compact; hidden from assistive technology), a heading,
 * a hint and the actions. `icon` is the slot's name before F8. The heading takes the headline role; a screen's
 * whole-page state (Today's first run and error) passes `titleRole="title"`, 20/26 and 18/24 on phones. The hint
 * is body text in `fg.secondary` (the kit sheet's and Today's `.empty p`).
 */
export const EmptyState = ({
  title,
  hint,
  action,
  icon,
  compact = false,
  titleRole = 'headline',
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
  titleRole?: 'headline' | 'title';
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
      {...TYPE_ROLE_STYLES[titleRole]}
      color="fgPrimary"
      textAlign="center"
    >
      {title}
    </Text>
    {hint ? (
      <Text
        {...TYPE_ROLE_STYLES.body}
        color="fgSecondary"
        textAlign="center"
        maxWidth={320}
        // Web only (Today's `.empty p`): even lines, no lone last word. React Native has no such style.
        {...(isWeb && { style: { textWrap: 'balance' } })}
      >
        {hint}
      </Text>
    ) : null}
    {action ? (
      <XStack flexWrap="wrap" gap={16} alignItems="center" justifyContent="center" marginTop={6}>
        {action}
      </XStack>
    ) : null}
  </YStack>
);
