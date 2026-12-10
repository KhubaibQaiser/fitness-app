'use client';

import { use } from 'react';
import { ClientPageScreen } from '@gymos/app/features/client-page/client-page-screen';

const Page = ({ params }: { params: Promise<{ clientId: string }> }) => {
  const { clientId } = use(params);
  return <ClientPageScreen key={clientId} clientId={clientId} section="overview" />;
};
export default Page;
