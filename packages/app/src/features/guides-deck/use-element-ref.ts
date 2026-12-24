'use client';

import { useCallback, useRef } from 'react';

export const useElementRef = () => {
  const element = useRef<HTMLElement | null>(null);
  const attach = useCallback((node: unknown) => {
    element.current = node instanceof HTMLElement ? node : null;
  }, []);
  return [element, attach] as const;
};
