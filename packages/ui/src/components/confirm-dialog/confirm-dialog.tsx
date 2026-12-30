'use client';

import { useRef } from 'react';
import { AlertDialog, type TamaguiElement } from 'tamagui';
import { TYPE_ROLE_STYLES } from '../typography';
import { useOverlayShadow } from '../use-overlay-shadow';
import { ConfirmActions } from './components/confirm-actions';
import type { ConfirmDialogProps } from './confirm-dialog-types';

/**
 * Web confirm (kit sheet §7): solid `bg.raised` with the mode's overlay shadow over the scrim (never glass),
 * an alertdialog named by its question with the body as its description. Focus starts on Cancel, the safe
 * action; the destructive action sits at the inline end. Escape is the only path to `onCancel` besides Cancel
 * itself: an alertdialog ignores presses outside it. Phones: the system alert (`.native.tsx`).
 */
export const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const shadow = useOverlayShadow();
  const cancelRef = useRef<TamaguiElement | null>(null);
  return (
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
          boxShadow={shadow}
          // Focus starts on Cancel, the safe action; the dialog would otherwise leave it on the page.
          onOpenAutoFocus={(details) => {
            const node = cancelRef.current;
            if (!node || !('focus' in node) || typeof node.focus !== 'function') return;
            details.cancel();
            node.focus();
          }}
        >
          <AlertDialog.Title {...TYPE_ROLE_STYLES.label} fontWeight="600" color="$fgPrimary">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description {...TYPE_ROLE_STYLES.body} color="$fgPrimary">
            {description}
          </AlertDialog.Description>
          <ConfirmActions
            cancelLabel={cancelLabel}
            confirmLabel={confirmLabel}
            onCancel={onCancel}
            onConfirm={onConfirm}
            cancelRef={cancelRef}
          />
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog>
  );
};
