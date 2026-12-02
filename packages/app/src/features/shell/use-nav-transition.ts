'use client';

import { useEffect, useRef } from 'react';
import { navTransition, type NavTransition } from './nav-transition';

/** The transition class for the route change this render shows; the last path is kept after commit. */
export const useNavTransition = (pathname: string): NavTransition => {
  const last = useRef(pathname);
  useEffect(() => {
    last.current = pathname;
  }, [pathname]);
  return navTransition(last.current, pathname);
};
