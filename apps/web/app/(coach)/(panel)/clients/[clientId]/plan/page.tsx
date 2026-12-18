'use client';

import { use } from 'react';
import { PlanDeckScreen } from '@gymos/app/features/plan-deck/plan-deck-screen';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return <PlanDeckScreen clientId={clientId} />;
};
export default Page;
