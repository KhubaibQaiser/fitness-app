'use client';

import { Text, XStack, YStack } from 'tamagui';
import { CircleAlert } from './form-icons';
import { TYPE_ROLE_STYLES } from './typography';

/**
 * Error in the label role with an icon, or helper text in the caption role. `announce` makes the error an
 * alert, for a message that appears after an action (the signature pad's fix message).
 */
export const FieldMessage = ({
  errorId,
  hintId,
  error,
  hint,
  announce = false,
}: {
  errorId: string;
  hintId: string;
  error: string | null;
  hint: string | null;
  announce?: boolean;
}) =>
  error ? (
    <XStack gap={6} alignItems="flex-start">
      <YStack marginTop={1} flexShrink={0}>
        <CircleAlert size={16} color="statusDangerText" />
      </YStack>
      <Text
        id={errorId}
        {...(announce ? { role: 'alert' as const } : {})}
        {...TYPE_ROLE_STYLES.label}
        color="$statusDangerText"
        flex={1}
      >
        {error}
      </Text>
    </XStack>
  ) : hint ? (
    <Text id={hintId} {...TYPE_ROLE_STYLES.caption} color="$fgSecondary">
      {hint}
    </Text>
  ) : null;
