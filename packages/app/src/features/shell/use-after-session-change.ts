'use client';

import { useRouter } from 'solito/navigation';

/** After sign-in or sign-out, web moves to the page for the new session (`.native.ts` leaves it to the guard). */
export const useAfterSessionChange = (): ((href: '/' | '/login') => void) => {
  const router = useRouter();
  return (href) => {
    router.replace(href);
  };
};
