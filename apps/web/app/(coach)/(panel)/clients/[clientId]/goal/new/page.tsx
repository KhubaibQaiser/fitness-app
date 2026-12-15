'use client';

import { use } from 'react';
import { GoalFormScreen } from '@gymos/app/features/goal-form';
import { ClientGate } from '../../../../../../../components/client-gate';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <GoalFormScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
