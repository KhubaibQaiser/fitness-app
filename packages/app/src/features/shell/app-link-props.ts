import type { ReactNode } from 'react';

/** `AppLink`'s props, shared by the web and native files so they cannot drift. */
export type AppLinkProps = {
  href: string;
  target?: '_blank';
  className?: string;
  children: ReactNode;
};
