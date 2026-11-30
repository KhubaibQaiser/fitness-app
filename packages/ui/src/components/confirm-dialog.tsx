'use client';

import { AlertDialog, XStack } from 'tamagui';
import { DangerButton, OutlineButton } from './buttons';
import type { ConfirmDialogProps } from './confirm-dialog-types';
import { TYPE_ROLE_STYLES } from './typography';

/**
 * Web confirm (kit sheet §7): solid `bg.raised` with the overlay shadow over the scrim (never glass), an
 * alertdialog named by its question with the body as its description. Focus starts on Cancel, the safe
 * action; the destructive action sits at the inline end. Phones: the system alert (`.native.tsx`).
 */
export const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => (
  <AlertDialog
    open={open}
    onOpenChange={(next) => {
      if (!next) onCancel();
    }}
  >
    <AlertDialog.Portal>
      <AlertDialog.Overlay key="overlay" backgroundColor="$scrim" opacity="enter:0 exit:0" />
      <AlertDialog.Content
        key="content"
        backgroundColor="$bgRaised"
        borderRadius={14}
        padding="5"
        gap="3"
        width="92%"
        maxWidth={440}
        boxShadow="0 12px 32px -8px rgba(22,26,32,0.22)"
      >
        <AlertDialog.Title {...TYPE_ROLE_STYLES.label} fontWeight="600" color="$fgPrimary">
          {title}
        </AlertDialog.Title>
        <AlertDialog.Description {...TYPE_ROLE_STYLES.body} color="$fgPrimary">
          {description}
        </AlertDialog.Description>
        <XStack gap="3" justifyContent="flex-end" flexWrap="wrap">
          <AlertDialog.Cancel asChild>
            <OutlineButton onPress={onCancel}>{cancelLabel}</OutlineButton>
          </AlertDialog.Cancel>
          <AlertDialog.Action asChild>
            <DangerButton onPress={onConfirm}>{confirmLabel}</DangerButton>
          </AlertDialog.Action>
        </XStack>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog>
);
