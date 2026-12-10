'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { ClientsDeck } from '@gymos/app/features/clients/clients-deck';

// A layout keeps its state across its pages' navigations (Next's layouts and pages guide), so the roster stays
// mounted from `/clients` to `/clients/{id}` and back.
const Layout = ({ children }: { children: ReactNode }) => (
  <ClientsDeck pathname={usePathname()}>{children}</ClientsDeck>
);

export default Layout;
