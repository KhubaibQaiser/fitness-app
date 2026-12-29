'use client';

import type { ConfirmDialogProps } from './confirm-dialog-types';
import { useNativeConfirm } from './use-native-confirm';

/** Phones: the system alert draws itself; this renders nothing. */
export const ConfirmDialog = (props: ConfirmDialogProps) => {
  useNativeConfirm(props);
  return null;
};
