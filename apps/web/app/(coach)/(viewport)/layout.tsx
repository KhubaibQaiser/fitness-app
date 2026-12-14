import type { ReactNode } from 'react';
import { FullViewportFrame } from '@gymos/app/features/shell/full-viewport-frame';

// The Glass Deck routes (`RouteEntry.fullViewport`): the screen owns the window inside the shell's frame, under the
// one navigation (ruling O210; ADR-0028 W4-shell v2, O362).
const Layout = ({ children }: { children: ReactNode }) => (
  <FullViewportFrame>{children}</FullViewportFrame>
);

export default Layout;
