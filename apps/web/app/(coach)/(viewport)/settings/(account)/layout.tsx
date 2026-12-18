'use client';

import type { ReactNode } from 'react';
import { AccountScreen } from '@gymos/app/features/account/account-screen';

// Drawn by the layout, not the page, so a return visit paints from the query cache at once and refetches behind it
// (docs/revamp/design/shared/design.md 9.57). The page renders nothing.
const Layout = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <AccountScreen />
  </>
);

export default Layout;
