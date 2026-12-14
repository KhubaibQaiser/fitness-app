'use client';

import { usePathname } from 'solito/navigation';

/**
 * The URL's path on web, through Solito. Under Next's App Router it is always a string; Solito types it as
 * possibly undefined (its native side), so undefined here is a wiring bug and throws instead of drawing `/`'s chrome.
 */
export const useWebPathname = (caller: string): string => {
  const pathname = usePathname();
  if (pathname === undefined)
    throw new Error(`${caller}: usePathname returned no path outside the Next router`);
  return pathname;
};
