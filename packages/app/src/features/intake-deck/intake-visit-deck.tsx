'use client';

import { IntakeDeck } from './intake-deck';
import { useIntakeVisit } from './use-intake-visit';

/** The intake for the draft in the address, or a new one; each visit has its own state. */
export const IntakeVisitDeck = () => {
  const { key, ...visit } = useIntakeVisit();
  return <IntakeDeck key={key} visit={visit} />;
};
