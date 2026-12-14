import { Suspense, type ReactNode } from 'react';
import { ClientsUrlDeck } from './clients-url-deck';

// A layout keeps its state across its pages' navigations (Next's layouts and pages guide), so the roster stays
// mounted from `/clients` to `/clients/{id}` and back. The deck reads the URL (the open client), which Next can't
// while it builds the static shell of a `[clientId]` route, so it is a leaf under its own Suspense, beside the pages
// and not around them (ADR-0028 W4-shell v2, O364). Their skeletons come with later route tasks.
const Layout = ({ children }: { children: ReactNode }) => (
  <>
    <Suspense fallback={null}>
      <ClientsUrlDeck />
    </Suspense>
    {children}
  </>
);

export default Layout;
