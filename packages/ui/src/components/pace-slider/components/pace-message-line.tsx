'use client';

import { Text, XStack, YStack } from 'tamagui';
import { AlertTriangle } from '../../../icons';
import { CircleAlert } from '../../form-icons';
import { TYPE_ROLE_STYLES } from '../../typography';
import type { PaceMessage } from '../pace-floor';

/**
 * The slider's line in the kit's field-message style: the floor as the field error (label role, circle
 * alert, as the kit sheet draws it), the "beyond" warning in the warning text tone with its icon, and a
 * custom pace or the helper in the caption role.
 */
export const PaceMessageLine = ({ id, message }: { id: string; message: PaceMessage }) => {
  const strong = message.kind === 'error' || message.kind === 'warning';
  const tone =
    message.kind === 'error'
      ? 'statusDangerText'
      : message.kind === 'warning'
        ? 'statusWarningText'
        : 'fgSecondary';
  return (
    <XStack gap={6} alignItems="flex-start" marginTop={4}>
      {strong ? (
        <YStack marginTop={1} flexShrink={0}>
          {message.kind === 'error' ? (
            <CircleAlert size={16} color={tone} />
          ) : (
            <AlertTriangle size={16} color={tone} />
          )}
        </YStack>
      ) : null}
      <Text
        id={id}
        flex={1}
        {...(strong ? TYPE_ROLE_STYLES.label : TYPE_ROLE_STYLES.caption)}
        color={`$${tone}`}
      >
        {message.text}
      </Text>
    </XStack>
  );
};
