'use client';

import { use, type ReactNode } from 'react';
import { PanelFrame } from '@gymos/app/features/shell/panel-frame';
import { ClientGate } from '../../../../../components/client-gate';

// A client's panel screens (plan, dietary, goal, vitals), not Glass Deck yet. The gate sits outside the frame, so an
// unknown, foreign or malformed client draws the coach 404 in place of the whole panel, top bar included (ADR-0028
// O365). The client comes from the layout's `params` (Next `layout.md`), not from a URL read, and nothing waits around
// `children`.
const Layout = ({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ clientId: string }>;
}) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId}>
      <PanelFrame>{children}</PanelFrame>
    </ClientGate>
  );
};

export default Layout;
