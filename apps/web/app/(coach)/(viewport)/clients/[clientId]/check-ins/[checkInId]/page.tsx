'use client';

import { use } from 'react';
import { CheckInScreen } from '@gymos/app/features/check-in-deck/check-in-screen';
import { ClientGate } from '../../../../../../../components/client-gate';

// The finished check-in is the same Glass Deck screen, opened on a saved check-in (S07).
const Page = ({ params }: { params: Promise<{ clientId: string; checkInId: string }> }) => {
  const { clientId, checkInId } = use(params);
  return (
    <ClientGate clientId={clientId} checkInId={checkInId}>
      <CheckInScreen clientId={clientId} checkInId={checkInId} />
    </ClientGate>
  );
};
export default Page;
