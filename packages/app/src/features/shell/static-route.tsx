'use client';

import type { ReactNode } from 'react';
import { StaticRouteContext } from './static-route-context';

/**
 * Names the route a `loading.tsx` stands in for. Under Cache Components the fallback is the static shell, where a
 * read of the URL or params suspends the prerender (Next `migrating-to-cache-components.md:716`), so an
 * `AppScreen` inside takes its chrome from this pattern instead and draws no task client line (ADR-0028 W4).
 */
export const StaticRoute = ({ pattern, children }: { pattern: string; children: ReactNode }) => (
  <StaticRouteContext value={pattern}>{children}</StaticRouteContext>
);
