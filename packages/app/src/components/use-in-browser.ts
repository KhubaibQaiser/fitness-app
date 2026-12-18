import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * False in a server render, the build's prerender and hydration; true in the browser after that, and at once
 * on a client navigation (no extra commit, unlike a `mounted` state set in an effect).
 */
export const useInBrowser = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
