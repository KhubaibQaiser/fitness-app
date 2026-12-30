'use client';

import { useId, type ReactNode } from 'react';
import { Sheet, YStack } from 'tamagui';
import { RaisedSurface } from '../field-css';
import {
  gymosSheetFrameRadius,
  gymosSheetOverlayColor,
  gymosSheetTransition,
} from './gymos-sheet-motion';
import { SheetHeader } from './sheet-header';
import { useSheetGlass } from './use-sheet-glass';

type GymosSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/**
 * The bottom sheet (kit sheet §7): a short task over the scrim, on sheet glass on web (20 px blur below
 * 744 px, 32 px from it), named by its title. Fields inside draw the strong control edge.
 */
export const GymosSheet = ({ open, onClose, title, children }: GymosSheetProps) => {
  const titleId = useId();
  const glass = useSheetGlass(false);
  return (
    <Sheet
      modal
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onClose();
      }}
      snapPointsMode="fit"
      dismissOnSnapToBottom
      transition={gymosSheetTransition}
    >
      {/* opacity 1: Tamagui 3's Sheet.Overlay skin defaults to 0.45, which thinned the backdrop. */}
      <Sheet.Overlay
        opacity="1 enter:0 exit:0"
        backgroundColor={gymosSheetOverlayColor}
        onPress={onClose}
      />
      <Sheet.Container
        role="dialog"
        aria-modal
        aria-labelledby={titleId}
        padding="5"
        gap="3"
        maxHeight="85%"
      >
        <Sheet.Background
          {...(glass?.props ?? {})}
          borderTopStartRadius={gymosSheetFrameRadius}
          borderTopEndRadius={gymosSheetFrameRadius}
          backgroundColor={glass ? undefined : '$bgRaised'}
        />
        {glass ? (
          <style href="gymos-glass" precedence="default">
            {glass.css}
          </style>
        ) : null}
        <YStack
          alignSelf="center"
          width={36}
          height={4}
          borderRadius={2}
          backgroundColor="$borderControl"
          aria-hidden
        />
        <SheetHeader id={titleId} title={title} onClose={onClose} />
        <RaisedSurface.Provider value>
          <YStack>{children}</YStack>
        </RaisedSurface.Provider>
      </Sheet.Container>
    </Sheet>
  );
};
