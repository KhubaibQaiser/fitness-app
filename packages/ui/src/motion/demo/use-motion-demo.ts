'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'tamagui';

const LOAD_MS = 1200;
const BUSY_MS = 1500;

/** State for the F4 motion demo. Each `replay` bump remounts the entrances so they play again. */
export const useMotionDemo = () => {
  const theme = useTheme();
  const [replay, setReplay] = useState(0);
  const [visible, setVisible] = useState(true);
  const [count, setCount] = useState(128);
  const [kcal, setKcal] = useState(1840);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<'toast' | 'snackbar' | null>(null);
  const [busyRun, setBusyRun] = useState(0);
  // A JS-thread clock at 10 Hz, only so the JS-busy check shows the JS thread stopping while the
  // UI-thread draw keeps going. Product code never drives motion from React state.
  const [jsTicks, setJsTicks] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setJsTicks((ticks) => ticks + 1), 100);
    return () => clearInterval(id);
  }, []);

  return {
    stroke: String(theme.actionBg?.val),
    replay,
    visible,
    count,
    kcal,
    loading,
    toast,
    busyRun,
    jsTicks,
    replayAll: () => setReplay((value) => value + 1),
    toggleVisible: () => setVisible((value) => !value),
    bump: () => setCount((value) => value + 1),
    // A second change lands 60 ms into the first roll; the columns must retarget, not queue.
    interrupt: () => {
      setCount((value) => value + 3);
      setTimeout(() => setCount((value) => value + 68), 60);
    },
    addKcal: () => setKcal((value) => value + 135),
    load: () => {
      setLoading(true);
      setTimeout(() => setLoading(false), LOAD_MS);
    },
    showToast: (kind: 'toast' | 'snackbar') => setToast(kind),
    hideToast: () => setToast(null),
    // Starts a draw-in, then blocks the JS thread for 1.5 s.
    blockJs: () => {
      setBusyRun((value) => value + 1);
      setTimeout(() => {
        const end = Date.now() + BUSY_MS;
        while (Date.now() < end) {
          // Busy on purpose: the draw-in must keep running on the UI thread.
        }
      }, 50);
    },
  };
};
