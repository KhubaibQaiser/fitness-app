'use client';

import type { Ref } from 'react';
import { XStack, type TamaguiElement } from 'tamagui';
import { DangerButton } from '../../danger-button';
import { OutlineButton } from '../../outline-button';

/**
 * The confirm dialog's two buttons, each named by its own label and calling only its own handler (review
 * B2: Tamagui's close wrapper named both "Dialog Close" and fired Cancel from the destructive action too).
 * Cancel comes first and takes focus through `cancelRef`; the destructive action sits at the inline end.
 */
export const ConfirmActions = ({
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  cancelRef,
}: {
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  cancelRef?: Ref<TamaguiElement>;
}) => (
  <XStack gap="3" justifyContent="flex-end" flexWrap="wrap">
    <OutlineButton {...(cancelRef !== undefined ? { ref: cancelRef } : {})} onPress={onCancel}>
      {cancelLabel}
    </OutlineButton>
    <DangerButton onPress={onConfirm}>{confirmLabel}</DangerButton>
  </XStack>
);
