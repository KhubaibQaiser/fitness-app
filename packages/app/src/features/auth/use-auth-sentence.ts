'use client';

import { useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import type { Text } from 'react-native';
import { useReducedMotion } from '@gymos/ui';
import { authSentenceSwap } from './auth-motion';
import { AUTH } from './auth-spec';

type Node = ComponentRef<typeof Text>;

/**
 * The sentence on the sky when it changes (5.1): the new one is in the flow and sets the box at once, the old
 * one is laid over it for the 100 ms it takes to fade. Reduced motion changes it at once (7.10).
 */
export const useAuthSentence = (text: string) => {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(text);
  const [leaving, setLeaving] = useState<string | null>(null);
  if (shown !== text) {
    setShown(text);
    setLeaving(reduced ? null : shown);
  }
  const next = useRef<Node>(null);
  const old = useRef<Node>(null);
  useLayoutEffect(
    function animateAuthSentenceReplacement() {
      if (leaving === null) return;
      authSentenceSwap(old.current, next.current, reduced);
      const timer = setTimeout(() => setLeaving(null), AUTH.sentence.outMs);
      return () => clearTimeout(timer);
    },
    [leaving, text, reduced],
  );
  return { leaving, next, old };
};
