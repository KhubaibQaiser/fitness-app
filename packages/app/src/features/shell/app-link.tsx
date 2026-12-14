'use client';

import type { ReactNode } from 'react';
import { Link } from 'solito/link';
import { usePathname } from 'solito/navigation';
import { navTransitionTypes } from './nav-transition';

type Props = { href: string; target?: '_blank'; className?: string; children: ReactNode };

/**
 * Web: the app's link, Next's Link (Solito's on web) tagged with the navigation's transition type, which F4's route
 * transition maps to a class (`route-transition-view.tsx`). Native: `app-link.native.tsx`.
 */
export const AppLink = (props: Props) => {
  const pathname = usePathname();
  if (pathname === undefined)
    throw new Error('AppLink: usePathname returned undefined outside the Next router');
  return <Link {...props} transitionTypes={navTransitionTypes(pathname, props.href)} />;
};
