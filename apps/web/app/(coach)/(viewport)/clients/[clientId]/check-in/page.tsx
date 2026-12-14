'use client';

import { use } from 'react';
import { CheckInScreen } from '@gymos/app/features/check-in-deck/check-in-screen';

// Glass Deck check-in (S07) owns the viewport inside the shell.
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return <CheckInScreen clientId={clientId} />;
};
export default Page;
