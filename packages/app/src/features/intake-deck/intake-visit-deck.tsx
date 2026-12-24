'use client';

import { IntakeDeck } from './intake-deck';
import { useIntakeVisit } from './use-intake-visit';

export const IntakeVisitDeck = () => {
  const { key, ...visit } = useIntakeVisit();
  return <IntakeDeck key={key} visit={visit} />;
};
