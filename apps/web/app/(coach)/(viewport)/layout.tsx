import { Suspense, type ReactNode } from 'react';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';
import { ClientRouteGuard } from '../../../components/client-route-guard';

// The Glass Deck routes (`RouteEntry.fullViewport`): the screen owns the window inside the shell's frame, under the
// one navigation (ruling O210; ADR-0028 W4-shell v2, O362). The guard reads the client in the address, which Next
// can't while it builds a `[clientId]` route's static shell, so it is a leaf under its own Suspense, beside the
// frame and not around it; it sends an unknown or foreign client to the 404 (O365).
const Layout = ({ children }: { children: ReactNode }) => (
  <>
    <Suspense fallback={null}>
      <ClientRouteGuard />
    </Suspense>
    <FullViewportFrame>{children}</FullViewportFrame>
  </>
);

export default Layout;
