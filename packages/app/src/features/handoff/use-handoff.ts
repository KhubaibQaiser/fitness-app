'use client';

import { useSyncExternalStore } from 'react';
import { handoffStore } from './handoff-store';

/** The hand-off's state, for a component that draws by it. */
export const useHandoff = () =>
  useSyncExternalStore(handoffStore.subscribe, handoffStore.get, handoffStore.get);
