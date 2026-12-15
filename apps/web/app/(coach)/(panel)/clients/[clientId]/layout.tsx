'use client';

import { use, type ReactNode } from 'react';
import { ClientGate } from '../../../../../components/client-gate';

// A client's panel screens (plan, dietary, goal, vitals), inside the group's one `PanelFrame`. An unknown, foreign
// or malformed client draws the coach 404 in place of the page, inside the frame's `main` under its top bar, as
// Next draws `not-found.js` inside its layouts; the old panel routes keep the top bar until they move to the Glass
// Deck frame (ADR-0028 O365, owner 2026-12-15). The client comes from the layout's `params` (Next `layout.md`), not
// from a URL read, and nothing waits around `children`.
const Layout = ({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ clientId: string }>;
}) => {
  const { clientId } = use(params);
  return (
    <ClientGate clientId={clientId} placement="panel">
      {children}
    </ClientGate>
  );
};

export default Layout;
