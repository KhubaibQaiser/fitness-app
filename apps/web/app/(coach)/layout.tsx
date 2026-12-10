import { HydrationBoundary } from '@tanstack/react-query';
import { type ReactNode } from 'react';
import { hasSession } from '../../lib/has-session';
import { dehydrateCoachQueries } from '../../lib/prefetch-coach';
import { requestCookieHeader } from '../../lib/request-cookies';
import { CoachShell } from './coach-shell';

const CoachLayout = async ({ children }: { children: ReactNode }) => {
  // No session: only an address the sign-in proxy does not see (an image path) gets here, and it is the
  // signed-out 404 (inbox design.md 5.13), drawn without the shell.
  if (!(await hasSession())) return children;
  const cookieHeader = await requestCookieHeader();
  const state = await dehydrateCoachQueries({ cookieHeader, include: ['me', 'unread'] });

  return (
    <HydrationBoundary state={state}>
      <CoachShell>{children}</CoachShell>
    </HydrationBoundary>
  );
};

export default CoachLayout;
