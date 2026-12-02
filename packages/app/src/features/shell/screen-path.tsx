'use client';

import type { ReactNode } from 'react';
import { PathnameProvider } from '@gymos/platform';
import { routePath } from './route-map';

/**
 * A native stack's `screenLayout`: each mounted screen reads its own URL, not the focused one, so a
 * background tab keeps its own chrome while a task opens elsewhere (F6 N7).
 */
export const ScreenPath = ({
  route,
  children,
}: {
  route: { name: string; params?: object | undefined };
  children: ReactNode;
}) => (
  <PathnameProvider pathname={routePath(route.name, route.params)}>{children}</PathnameProvider>
);
