'use client';

import { useBackOr } from './use-back-navigation';

/**
 * Web build: the way out of a screen that may have been started from Today is the browser's back,
 * whatever `from` says: it already returns to Today (ruling O169 is for native).
 * Native build: `use-back-to-origin.native.ts`.
 */
export const useBackToOrigin = (parentHref: string) => useBackOr(parentHref);
