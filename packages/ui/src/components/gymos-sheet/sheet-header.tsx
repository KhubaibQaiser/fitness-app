'use client';

import { Text, XStack } from 'tamagui';
import { X } from '../../icons';
import { IconButton } from '../icon-button/icon-button';
import { TYPE_ROLE_STYLES } from '../typography';

/** A sheet's title and Close, the same on the side sheet, its full-screen page and the bottom sheet. */
export const SheetHeader = ({
  id,
  title,
  onClose,
}: {
  id: string;
  title: string;
  onClose: () => void;
}) => (
  <XStack alignItems="center" justifyContent="space-between" gap="3">
    <Text
      id={id}
      role="heading"
      {...TYPE_ROLE_STYLES.label}
      fontWeight="600"
      color="$fgPrimary"
      flex={1}
    >
      {title}
    </Text>
    <IconButton aria-label="Close" onPress={onClose} icon={<X size={18} color="fgPrimary" />} />
  </XStack>
);
