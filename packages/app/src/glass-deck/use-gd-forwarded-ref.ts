'use client';

import { useImperativeHandle, useRef, type Ref } from 'react';

/**
 * A ref the component owns, also handed to `forwarded` (a screen focusing the first failing input, 9.11).
 * `name` says whose it is when the element is not mounted: that is a bug, so it throws.
 */
export const useGdForwardedRef = <T>(forwarded: Ref<T> | undefined, name: string) => {
  const inner = useRef<T>(null);
  useImperativeHandle(forwarded, () => {
    if (inner.current === null) throw new Error(`${name}: the element is not mounted`);
    return inner.current;
  }, [forwarded, name]);
  return inner;
};
