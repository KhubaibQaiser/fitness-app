'use client';

import type { ReactNode } from 'react';
import { useHandoffGate } from './use-handoff-gate';

/**
 * Around Today's route. While sign-in's check draws, Today's route is already mounted under the auth layer
 * but draws nothing, so its entrance starts with the hand-off and not before it (auth design.md 7.9).
 */
export const HandoffGate = ({ children }: { children: ReactNode }) =>
  useHandoffGate() ? children : null;
