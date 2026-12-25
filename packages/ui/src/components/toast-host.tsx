'use client';

import { toast as show, Toast } from '@tamagui/toast';
import { Platform } from 'react-native';
import { useMedia } from 'tamagui';
import { useReducedMotion } from '../motion/use-reduced-motion';
import type { ToastSurface } from './toast-card';
import {
  TOAST_LOOK,
  TOAST_MAX_WIDTH,
  TOAST_VISIBLE,
  toastBottomOffset,
  toastDuration,
  toastRightOffset,
  type ToastVariant,
} from './toast-layout';
import type { ToastStayButtonState } from './toast/toast-content';
import { ToastLive } from './toast/toast-live';
import { ToastStack } from './toast/toast-stack';

export type { ToastVariant };
export type ToastAction = { label: string; onPress: () => void };

export type ToastMessage = string | { title: string; detail: string };

type ShowToast = (
  message: ToastMessage,
  action?: ToastAction,
  durationMs?: number,
) => string | number;

const showAs =
  (variant: ToastVariant): ShowToast =>
  (message, action, durationMs) => {
    const { title, detail } =
      typeof message === 'string' ? { title: message, detail: undefined } : message;
    // `type` is not on ExternalToast. toast.info / warning / error / success set it.
    return show[variant](title, {
      duration: durationMs ?? toastDuration(action !== undefined),
      ...(detail === undefined ? {} : { description: detail }),
      ...(action === undefined ? {} : { data: { label: action.label, onPress: action.onPress } }),
    });
  };

/** `toast()` is info. `toast.warning`, `toast.error` and `toast.success` are the other looks. */
export const toast: ShowToast & Record<ToastVariant, ShowToast> = Object.assign(showAs('info'), {
  info: showAs('info'),
  warning: showAs('warning'),
  error: showAs('error'),
  success: showAs('success'),
});

export const stayToast = ({
  id,
  kind,
  message,
  button,
  onLeave,
}: {
  id: string;
  kind: 'warning' | 'error';
  message: ToastMessage;
  button: ToastStayButtonState;
  onLeave: () => void;
}): void => {
  const { title, detail } =
    typeof message === 'string' ? { title: message, detail: undefined } : message;
  show[kind](title, { id, description: detail, data: { ...button, onLeave } });
};

export const dismissToast = (id: string): void => {
  show.dismiss(id);
};

export const dismissToasts = (): void => {
  show.dismiss();
};

/** One toast viewport for the app. Mount it once inside `TamaguiProvider`. */
export const ToastHost = ({
  surface,
  onArrive,
}: {
  surface: ToastSurface;
  onArrive?: (kind: ToastVariant) => void;
}) => {
  const desktop = useMedia().md === true;
  const reduced = useReducedMotion();
  return (
    <Toast
      position="bottom-right"
      duration={toastDuration(false)}
      visibleToasts={TOAST_VISIBLE}
      reducedMotion={reduced}
      expand
      gap={TOAST_LOOK.stackGap}
      toastHeight={TOAST_LOOK.twoLineHeight}
    >
      <ToastLive />
      <Toast.Viewport
        aria-live="off"
        alignItems="flex-end"
        // The stock viewport is a fixed 356px slab. On web, cap it and let the card shrink inside.
        // Desktop web only: a fixed corner pad. Native, and a narrow web window, keep `bottom: safe`
        // plus the offset, so the home indicator still clears the card.
        {...(Platform.OS === 'web'
          ? {
              flexDirection: 'column-reverse',
              gap: TOAST_LOOK.stackGap,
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
        <ToastStack surface={surface} onArrive={onArrive} />
      </Toast.Viewport>
    </Toast>
  );
};
