'use client';

import type { ReactNode } from 'react';
import { useInBrowser } from './use-in-browser';

/**
 * ADR-0028 W6, probe P4: a component that reads a suspense query sits under this gate, so the server render and
 * `next build` draw `fallback` and never run the query (no session there). Every suspense reader needs it.
 */
export const ClientOnly = ({ children, fallback }: { children: ReactNode; fallback: ReactNode }) =>
  useInBrowser() ? children : fallback;
