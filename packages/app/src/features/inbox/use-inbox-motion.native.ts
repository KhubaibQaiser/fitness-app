import { useCallback, useRef } from 'react';

/**
 * Native: the list's motion arrives with I4 (Reanimated layout transitions, not Web Animations on DOM nodes).
 * Until then the hook keeps the web hook's shape and moves nothing: no entrance, no re-flow, and no measured
 * boxes, so the lens has none to follow. Web: `use-inbox-motion.ts`.
 */
// ponytail: I4 replaces the refs below with the animated ones and gives the web hook the same portable shape.
export const useInboxMotion = (_keys: readonly string[], _ready: boolean, _reduced: boolean) => {
  const list = useRef<HTMLElement | null>(null);
  const tray = useRef<HTMLElement | null>(null);
  const register = useCallback(
    (_key: string) =>
      (_node: unknown): void =>
        undefined,
    [],
  );
  const box = (_key: string): { top: number; height: number } | null => null;
  return { register, list, tray, box };
};
