'use client';

import { Suspense } from 'react';
import { IntakeDeck } from './intake-deck';
import { IntakeVisitDeck } from './intake-visit-deck';
import type { IntakeVisit } from './use-intake-visit';

const WAITING: IntakeVisit = {
  coachId: null,
  resumeId: null,
  isWaiting: false,
  isRefused: false,
  onSaved: () => undefined,
  onHold: () => undefined,
  onEnding: () => undefined,
  onLeft: () => undefined,
};

export const IntakeScreen = () => (
  <Suspense fallback={<IntakeDeck visit={WAITING} />}>
    <IntakeVisitDeck />
  </Suspense>
);
