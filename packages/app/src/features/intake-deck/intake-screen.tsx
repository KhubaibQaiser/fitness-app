'use client';

import { Suspense } from 'react';
import { IntakeDeck } from './intake-deck';
import { IntakeVisitDeck } from './intake-visit-deck';
import type { IntakeVisit } from './use-intake-visit';

/** Drawn into the static page only, still waiting: nothing here is ever pressed or saved. */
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

/**
 * The new client intake's entry (S08). The address is read under Suspense, so the page stays static (Next,
 * `useSearchParams`, "Prerendering"; ADR-0028 W4) with the breathing layout as its first paint.
 */
export const IntakeScreen = () => (
  <Suspense fallback={<IntakeDeck visit={WAITING} />}>
    <IntakeVisitDeck />
  </Suspense>
);
