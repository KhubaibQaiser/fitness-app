'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AUTH_PATH, authBaseOfPath } from '@gymos/app/features/auth/auth-copy';
import { AuthScreen } from '@gymos/app/features/auth/auth-screen';

/**
 * The three public routes are one screen whose panel changes content, so the screen lives in the layout and
 * stays mounted across them; each route's page draws nothing of its own.
 */
const PublicLayout = ({ children }: { children: ReactNode }) => {
  const route = authBaseOfPath(usePathname());
  const router = useRouter();
  return (
    <>
      <AuthScreen route={route} onRoute={(base) => router.push(AUTH_PATH[base])} />
      {children}
    </>
  );
};

export default PublicLayout;
