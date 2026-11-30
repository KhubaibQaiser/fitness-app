import { useEffect } from 'react';
import { Alert } from 'react-native';
import type { ConfirmDialogProps } from './confirm-dialog-types';

/**
 * Phones: the system alert. Cancel has the `cancel` style (bold on iOS) and the action the `destructive`
 * style (danger text), never the brand tint. Dismissing it counts as Cancel.
 */
export const useNativeConfirm = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  useEffect(() => {
    if (!open) return;
    Alert.alert(
      title,
      description,
      [
        { text: cancelLabel, style: 'cancel', onPress: onCancel },
        { text: confirmLabel, style: 'destructive', onPress: onConfirm },
      ],
      { cancelable: true, onDismiss: onCancel },
    );
  }, [open, title, description, confirmLabel, cancelLabel, onConfirm, onCancel]);
};
