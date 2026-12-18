'use client';

import { use } from 'react';
import { PlanScreen } from '@gymos/app/features/plan';
import { ClientGate } from '../../../../../../../components/client-gate';

// The old plan editor on its own route, reached from the Glass Deck Plan's More sheet until part 5 builds editing
// (owner, O404). An unknown, foreign or malformed client draws the coach 404 in place of the screen, inside the panel
// frame's `main` under its top bar (ADR-0028 O365). The gate reads the client here, under this route's `loading.tsx`,
// and not in a layout: a layout's `params` read has no boundary of its own under Cache Components (Next `loading.md`).
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId} placement="panel">
      <PlanScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
