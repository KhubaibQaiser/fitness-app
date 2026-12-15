'use client';

import { use } from 'react';
import { PlanScreen } from '@gymos/app/features/plan';
import { ClientGate } from '../../../../../../components/client-gate';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <PlanScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
