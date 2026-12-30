'use client';

import type { RefObject } from 'react';
import type { UnitPrefs } from '@gymos/core/units';
import { useClientPageProgress, type ProgressQuery } from '../../../use-client-page-progress';
import { ClientPageProgressSection } from '../client-page-progress-section';

/** Progress's main region (design 5.8, 5.10): its model for this client, then the section. */
export const ClientPageProgress = ({
  query,
  clientId,
  units,
  reduced,
  desktop,
  scroller,
  say,
  onGo,
}: {
  query: ProgressQuery;
  clientId: string;
  units: UnitPrefs;
  reduced: boolean;
  desktop: boolean;
  scroller: RefObject<HTMLElement | null>;
  say: (words: string) => void;
  onGo: (href: string) => void;
}) => {
  const p = useClientPageProgress({ query, clientId, units, reduced, scroller, say });
  return (
    <ClientPageProgressSection
      p={p}
      desktop={desktop}
      goalHref={`/clients/${clientId}/goal/new`}
      onGo={onGo}
    />
  );
};
