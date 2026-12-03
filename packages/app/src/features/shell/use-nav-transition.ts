'use client';

import { useEffect, useState } from 'react';
import { navTransition, type NavTransition } from './nav-transition';

/**
 * The transition class for the route change this render shows. The last path is state, not a ref, so the
 * shell renders again with `none` once the navigation commits: `<ViewTransition default>` keeps the class
 * of the shell's last commit, and a later transition inside `#main` would replay the route animation.
 */
export const useNavTransition = (pathname: string): NavTransition => {
  const [last, setLast] = useState(pathname);
  useEffect(() => {
    setLast(pathname);
  }, [pathname]);
  return navTransition(last, pathname);
};
