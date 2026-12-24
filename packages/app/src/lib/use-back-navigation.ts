'use client';

import { useRouter } from 'solito/navigation';
import { backOrReplace } from './back-navigation';
import { movedSinceLoad } from './moved-since-load';

export const useBackOr = (parentHref: string) => {
  const { back, replace } = useRouter();
  return () => backOrReplace({ canGoBack: movedSinceLoad, back, replace }, parentHref);
};
