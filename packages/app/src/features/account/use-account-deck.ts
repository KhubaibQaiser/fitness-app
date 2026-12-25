'use client';

import { signOutAllFailedSave, unitFailedSave } from './account-failed-saves';
import { useAccountMotion } from './use-account-motion';
import { useAccountScreen } from './use-account-screen';

/** The Account screen's model and its entrance, for the screen to draw. */
export const useAccountDeck = () => {
  const m = useAccountScreen({ unit: unitFailedSave, signOutAll: signOutAllFailedSave });
  const motion = useAccountMotion({ ready: m.mounted && !m.loading, reduced: m.reduced });
  return { m, motion };
};
