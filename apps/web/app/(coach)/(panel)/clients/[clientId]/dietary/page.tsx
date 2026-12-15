'use client';

import { use } from 'react';
import { DietaryScreen } from '@gymos/app/features/dietary';
import { ClientGate } from '../../../../../../components/client-gate';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <DietaryScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
