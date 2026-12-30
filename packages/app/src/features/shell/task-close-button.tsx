'use client';

import { useState } from 'react';
import {
  DangerButton,
  GhostButton,
  GymosModal,
  IconButton,
  Text,
  X,
  XStack,
  YStack,
} from '@gymos/ui';
import { useBackToOrigin } from '../../lib/use-back-to-origin';
import { hasUnsavedEdits } from './use-unsaved-edits';

/** A phone task screen's Close (F6 requirement 2): it asks first when the screen has unsaved edits. */
export const TaskCloseButton = ({ parentHref }: { parentHref: string }) => {
  const back = useBackToOrigin(parentHref);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <IconButton
        tone="ghost"
        aria-label="Close"
        icon={<X size={20} color="fgPrimary" />}
        onPress={() => (hasUnsavedEdits() ? setAsking(true) : back())}
      />
      <GymosModal open={asking} onClose={() => setAsking(false)} title="Discard your changes?">
        <YStack gap="4">
          <Text color="fgPrimary">Your edits on this screen haven’t been saved.</Text>
          <XStack gap="3" justifyContent="flex-end">
            <GhostButton onPress={() => setAsking(false)}>Keep editing</GhostButton>
            <DangerButton
              onPress={() => {
                setAsking(false);
                back();
              }}
            >
              Discard
            </DangerButton>
          </XStack>
        </YStack>
      </GymosModal>
    </>
  );
};
