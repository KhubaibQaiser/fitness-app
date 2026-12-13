import { Suspense, type ReactNode } from 'react';
import { ClientsUrlDeck } from './clients-url-deck';

// A layout keeps its state across its pages' navigations (Next's layouts and pages guide), so the roster stays
// mounted from `/clients` to `/clients/{id}` and back. The deck reads the URL (the open client), which Next can't
// while it builds the static shell of a `[clientId]` route, so it waits under Suspense there; the shell around it
// is still built (ADR-0028 W4-shell). Their skeletons come with later route tasks.
const Layout = ({ children }: { children: ReactNode }) => (
  <Suspense fallback={null}>
    <ClientsUrlDeck>{children}</ClientsUrlDeck>
  </Suspense>
);

export default Layout;
