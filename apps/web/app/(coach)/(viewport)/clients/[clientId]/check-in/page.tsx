'use client';

import { use } from 'react';
import { CheckInScreen } from '@gymos/app/features/check-in-deck/check-in-screen';
import { ClientGate } from '../../../../../../components/client-gate';

// Glass Deck check-in (S07) owns the viewport inside the shell.
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <CheckInScreen clientId={clientId} />
    </ClientGate>
  );
};
export default Page;
