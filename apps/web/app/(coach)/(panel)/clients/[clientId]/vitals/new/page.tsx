'use client';

import { use } from 'react';
import { VitalsEntryScreen } from '@gymos/app/features/vitals-entry';
import { ClientGate } from '../../../../../../../components/client-gate';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <VitalsEntryScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
