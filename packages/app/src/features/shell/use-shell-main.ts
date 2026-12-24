'use client';

import { useContext, useEffect, useId } from 'react';
import { ShellMainContext } from './shell-main-context';

export const useShellMain = () => {
  const id = useId();
  const setMain = useContext(ShellMainContext);
  useEffect(() => {
    if (setMain === null) return undefined;
    setMain(id);
    return () => setMain((current) => (current === id ? undefined : current));
  }, [id, setMain]);
  return id;
};
