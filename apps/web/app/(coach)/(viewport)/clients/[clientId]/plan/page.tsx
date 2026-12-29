'use client';

import { use } from 'react';
import { PlanDeckScreen } from '@gymos/app/features/plan-deck/plan-deck-screen';
import { ClientGate } from '../../../../../../components/client-gate';

// Glass Deck Plan (S06) owns the viewport inside the shell. An unknown, foreign or malformed client draws the coach
// 404 in its place (ADR-0028 O365).
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <PlanDeckScreen key={clientId} clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
