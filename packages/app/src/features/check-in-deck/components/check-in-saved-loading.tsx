'use client';

import { useInBrowser } from '../../../components/use-in-browser';
import { CheckInFinishedSkeleton } from './check-in-finished-skeleton';
import { CheckInSky } from './check-in-sky';

/**
 * The saved check-in's `loading.tsx` in the static shell, where the client id and the check-in id are not known
 * (ADR-0028 W4): the veiled sky, which is all a hard load draws before the screen mounts, and the finished
 * check-in's skeleton once in the browser, which a client navigation draws on its first commit (owner D2, 2026-12-16).
 */
export const CheckInSavedLoading = () => {
  const inBrowser = useInBrowser();
  return <CheckInSky>{inBrowser ? <CheckInFinishedSkeleton /> : null}</CheckInSky>;
};
