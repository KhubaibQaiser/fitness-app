'use client';

import { use } from 'react';
import { VitalsEntryScreen } from '@gymos/app/features/vitals-entry';
import { ClientGate } from '../../../../../../../components/client-gate';

// An unknown, foreign or malformed client draws the coach 404 in place of the screen, inside the panel frame's
// `main` under its top bar (ADR-0028 O365). The gate reads the client here, under this route's `loading.tsx`, and
// not in a layout: a layout's `params` read has no boundary of its own under Cache Components (Next `loading.md`).
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId} placement="panel">
      <VitalsEntryScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
