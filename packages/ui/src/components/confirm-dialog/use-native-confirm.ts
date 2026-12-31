import { useEffect, useLayoutEffect, useRef } from 'react';
import { Alert } from 'react-native';
import type { ConfirmDialogProps } from './confirm-dialog-types';

/**
 * Phones: the system alert. Cancel has the `cancel` style (bold on iOS) and the action the `destructive`
 * style (danger text), never the brand tint. Dismissing it counts as Cancel. It shows once per open,
 * whatever the parent re-renders: the texts and callbacks are read from a ref (review B3).
 */
export const useNativeConfirm = (props: ConfirmDialogProps) => {
  const latest = useRef(props);
  useLayoutEffect(
    function syncNativeAlertActions() {
      latest.current = props;
    },
    [props],
  );
  useEffect(
    function showNativeConfirm() {
      if (!props.open) return;
      const p = latest.current;
      Alert.alert(
        p.title,
        p.description,
        [
          {
            text: p.cancelLabel ?? 'Cancel',
            style: 'cancel',
            onPress: () => latest.current.onCancel(),
          },
          {
            text: p.confirmLabel,
            style: 'destructive',
            onPress: () => latest.current.onConfirm(),
          },
        ],
        { cancelable: true, onDismiss: () => latest.current.onCancel() },
      );
    },
    [props.open],
  );
};
