'use client';

import { usePathname } from 'solito/navigation';
import { useShownUrl } from './use-nav-transition';

/** Keeps the URL on show for the route transition (`use-nav-transition.ts`). A leaf: it reads the URL. */
export const ShownUrl = () => {
  useShownUrl(usePathname() ?? '/');
  return null;
};
