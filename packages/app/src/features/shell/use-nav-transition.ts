'use client';

import { useEffect, useState } from 'react';
import { navTransition, type NavTransition } from './nav-transition';

// The URL on show, kept by `ShownUrl` under every frame. The transition's frame mounts and unmounts with the old
// frame, so a frame that mounts on a navigation starts from the URL the coach came from, as before.
// ponytail: one value per window; the server never writes it (effects don't run there).
let shownUrl: string | null = null;

/** Records the URL on show once a navigation commits (`ShownUrl`). */
export const useShownUrl = (pathname: string) => {
  useEffect(() => {
    shownUrl = pathname;
  }, [pathname]);
};

/**
 * The transition class for the route change this render shows. The last path is state, not a ref, so the
 * shell renders again with `none` once the navigation commits: `<ViewTransition default>` keeps the class
 * of the shell's last commit, and a later transition inside `#main` would replay the route animation.
 */
export const useNavTransition = (pathname: string): NavTransition => {
  const [last, setLast] = useState(() => shownUrl ?? pathname);
  useEffect(() => {
    setLast(pathname);
  }, [pathname]);
  return navTransition(last, pathname);
};
