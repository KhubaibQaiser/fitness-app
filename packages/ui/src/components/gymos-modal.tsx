'use client';

import type { ReactNode } from 'react';
import { Dialog, XStack } from 'tamagui';
import { X } from '../icons';
import { RaisedSurface } from './field-css';
import { IconButton } from './icon-button/icon-button';
import { TYPE_ROLE_STYLES } from './typography';
import { useOverlayShadow } from './use-overlay-shadow';

type GymosModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/** A titled dialog: solid `bg.raised` with the mode's overlay shadow (on web only sheets are glass, O66). */
export const GymosModal = ({ open, onClose, title, children }: GymosModalProps) => {
  const shadow = useOverlayShadow();
  return (
    <Dialog
      modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          key="overlay"
          backgroundColor="$scrim"
          opacity="enter:0 exit:0"
          onPress={onClose}
        />
        <Dialog.Content
          key="content"
          backgroundColor="$bgRaised"
          borderRadius={14}
          padding="5"
          width="92%"
          maxWidth={400}
          maxHeight="85%"
          gap="3"
          boxShadow={shadow}
        >
          <XStack alignItems="center" justifyContent="space-between" gap="3">
            {/* Dialog.Title (not a bare Text) so the primitive wires aria-labelledby. */}
            <Dialog.Title {...TYPE_ROLE_STYLES.label} fontWeight="600" color="$fgPrimary" flex={1}>
              {title}
            </Dialog.Title>
            <IconButton
              aria-label="Close"
              onPress={onClose}
              icon={<X size={18} color="fgPrimary" />}
            />
          </XStack>
          <RaisedSurface.Provider value>{children}</RaisedSurface.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
};
