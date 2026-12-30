'use client';

import { useId, type ReactNode } from 'react';
import { Dialog, ScrollView } from 'tamagui';
import { RaisedSurface } from '../field-css';
import { SheetHeader } from '../gymos-sheet/sheet-header';
import { useSideSheet } from './use-side-sheet';

type GymosSideSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/**
 * Web side sheet (kit sheet §7): 480 px of sheet glass at the window's inline end, under the glass top bar,
 * with no scrim. Below 744 px of window width the same content opens as a full-screen solid page with the
 * same header and Close (O66).
 */
export const GymosSideSheet = ({ open, onClose, title, children }: GymosSideSheetProps) => {
  const titleId = useId();
  const { wide, glass } = useSideSheet();
  return (
    <Dialog
      modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          key="side-sheet"
          {...(glass?.props ?? {})}
          aria-labelledby={titleId}
          position="fixed"
          top={0}
          bottom={0}
          end={0}
          width={wide ? 480 : '100%'}
          {...(wide ? {} : { start: 0 })}
          {...(glass ? {} : { backgroundColor: '$bgCanvas' })}
          padding="5"
          gap="4"
          opacity="enter:0 exit:0"
        >
          {wide && glass ? (
            <style href="gymos-glass" precedence="default">
              {glass.css}
            </style>
          ) : null}
          <SheetHeader id={titleId} title={title} onClose={onClose} />
          <RaisedSurface.Provider value={wide}>
            <ScrollView flex={1}>{children}</ScrollView>
          </RaisedSurface.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
};
