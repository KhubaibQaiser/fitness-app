'use client';

import { useEffect, useRef } from 'react';

export const useScreenTimeouts = () => {
  const pending = useRef(new Set<ReturnType<typeof setTimeout>>());
  const gone = useRef(false);
  useEffect(function clearScreenTimeoutsOnUnmount() {
    const timers = pending.current;
    gone.current = false;
    return () => {
      gone.current = true;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);
  return (run: () => void, ms: number) => {
    if (!gone.current) pending.current.add(setTimeout(run, ms));
  };
};
