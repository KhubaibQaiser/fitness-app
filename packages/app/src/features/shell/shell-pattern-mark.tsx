'use client';

import { useShellPatternMark } from './use-shell-pattern-mark';

/** Drawn by each `@chrome` slot page with its literal route pattern; draws nothing itself. */
export const ShellPatternMark = ({ pattern }: { pattern: string }) => {
  useShellPatternMark(pattern);
  return null;
};
