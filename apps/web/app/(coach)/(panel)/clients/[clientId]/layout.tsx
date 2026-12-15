'use client';

import { use, type ReactNode } from 'react';
import { NotFoundDeckScreen } from '@gymos/app/features/not-found/not-found-deck-screen';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';
import { PanelFrame } from '@gymos/app/features/shell/panel-frame';
import { useClientGone } from '../../../../../components/use-client-gone';

// A client's panel screens (plan, dietary, goal, vitals), not Glass Deck yet. An unknown, foreign or malformed client
// draws the coach 404 in place of the whole panel, top bar included, inside the Glass Deck frame that owns the one
// `main` landmark, as `(coach)/not-found.tsx` does (ADR-0028 O365). The client comes from the layout's `params`
// (Next `layout.md`), not from a URL read, and nothing waits around `children`.
const Layout = ({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ clientId: string }>;
}) => {
  const { clientId } = use(params);
  const gone = useClientGone(clientId);
  return gone ? (
    <FullViewportFrame>
      <NotFoundDeckScreen signedIn />
    </FullViewportFrame>
  ) : (
    <PanelFrame>{children}</PanelFrame>
  );
};

export default Layout;
