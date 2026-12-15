import type { ReactNode } from 'react';
import { PanelFrame } from '@gymos/app/features/shell/panel-frame';

// The routes that are not Glass Deck yet: the old panel with its top bar, inside the shell's frame (ADR-0028
// W4-shell v2, O362).
const Layout = ({ children }: { children: ReactNode }) => <PanelFrame>{children}</PanelFrame>;

export default Layout;
