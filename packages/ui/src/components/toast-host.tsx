'use client';

import { toast as show, Toast, type ToastItemRenderProps } from '@tamagui/toast';
import { Platform } from 'react-native';
import { useMedia } from 'tamagui';
import { useReducedMotion } from '../motion/use-reduced-motion';
import { ToastCard } from './toast-card';
import {
  TOAST_MAX_WIDTH,
  TOAST_VISIBLE,
  toastBottomOffset,
  toastDuration,
  toastRightOffset,
  type ToastVariant,
} from './toast-layout';

export type { ToastVariant };
export type ToastAction = { label: string; onPress: () => void };

type ShowToast = (message: string, action?: ToastAction) => string | number;

const showVariant = (variant: ToastVariant, message: string, action?: ToastAction) =>
  // `type` is not on ExternalToast. toast.info / warning / error / success set it.
  show[variant](message, {
    duration: toastDuration(action !== undefined),
    ...(action === undefined ? {} : { data: { label: action.label, onPress: action.onPress } }),
  });

const showInfo: ShowToast = (message, action) => showVariant('info', message, action);

/** `toast()` is info. `toast.warning`, `toast.error` and `toast.success` are the other looks. */
export const toast: ShowToast & Record<ToastVariant, ShowToast> = Object.assign(showInfo, {
  info: showInfo,
  warning: (message: string, action?: ToastAction) => showVariant('warning', message, action),
  error: (message: string, action?: ToastAction) => showVariant('error', message, action),
  success: (message: string, action?: ToastAction) => showVariant('success', message, action),
});

export const dismissToasts = (): void => {
  show.dismiss();
};

const renderItem = ({ toast: item, index, handleClose }: ToastItemRenderProps) =>
  index >= TOAST_VISIBLE ? null : (
    <Toast.Item key={item.id} toast={item} index={index} alignItems="flex-end">
      <ToastCard item={item} onClose={handleClose} />
    </Toast.Item>
  );

/** One toast viewport for the app. Mount it once inside `TamaguiProvider`. */
export const ToastHost = () => {
  const desktop = useMedia().md === true;
  const reduced = useReducedMotion();
  return (
    <Toast
      position="bottom-right"
      duration={toastDuration(false)}
      visibleToasts={TOAST_VISIBLE}
      reducedMotion={reduced}
    >
      <Toast.Viewport
        alignItems="flex-end"
        // The stock viewport is a fixed 356px slab. On web, cap it and let the card shrink inside.
        // Desktop web only: a fixed corner pad. Native, and a narrow web window, keep `bottom: safe`
        // plus the offset, so the home indicator still clears the card.
        {...(Platform.OS === 'web'
          ? {
              width: TOAST_MAX_WIDTH,
              maxWidth: 'calc(100vw - 32px)',
              ...(desktop
                ? {
                    bottom: toastBottomOffset(true),
                    marginBottom: 0,
                    // eslint-disable-next-line no-restricted-syntax
                    right: toastRightOffset(true),
                    // eslint-disable-next-line no-restricted-syntax
                    marginRight: 0,
                  }
                : {}),
            }
          : { maxWidth: TOAST_MAX_WIDTH })}
        offset={{
          bottom: toastBottomOffset(desktop),
          // @tamagui/toast's offset object has no logical edge, only this key.
          // eslint-disable-next-line no-restricted-syntax
          right: toastRightOffset(desktop),
        }}
      >
        <Toast.List renderItem={renderItem} />
      </Toast.Viewport>
      {process.env.NODE_ENV === 'development' ? (
        <div
          style={{
            position: 'fixed',
            top: 16,
            insetInlineStart: 16,
            zIndex: 100000,
            display: 'flex',
            gap: 8,
          }}
        >
          <button type="button" onClick={() => toast('Your session ended. Sign in again.')}>
            Info
          </button>
          <button type="button" onClick={() => toast.warning('Check the weight before you save.')}>
            Warning
          </button>
          <button type="button" onClick={() => toast.error('Could not save. Try again.')}>
            Error
          </button>
          <button type="button" onClick={() => toast.success('Plan published.')}>
            Success
          </button>
        </div>
      ) : null}
    </Toast>
  );
};
