'use client';

import { use } from 'react';
import { PlanScreen } from '@gymos/app/features/plan';

// The old plan editor on its own route, reached from the Glass Deck Plan's More sheet until part 5 builds editing
// (owner, O404). The client gate is the panel layout's.
const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return <PlanScreen clientId={clientId} />;
};
export default Page;
