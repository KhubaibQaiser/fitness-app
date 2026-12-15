import { Suspense, type ReactNode } from 'react';
import { PanelFrame } from '@gymos/app/features/shell/panel-frame';
import { ClientRouteGuard } from '../../../components/client-route-guard';

// The routes that are not Glass Deck yet: the old panel with its top bar, inside the shell's frame (ADR-0028
// W4-shell v2, O362). The guard is a leaf beside the frame, as in `(viewport)/layout.tsx` (O365).
const Layout = ({ children }: { children: ReactNode }) => (
  <>
    <Suspense fallback={null}>
      <ClientRouteGuard />
    </Suspense>
    <PanelFrame>{children}</PanelFrame>
  </>
);

export default Layout;
