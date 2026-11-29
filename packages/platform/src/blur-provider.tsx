'use client';

import type { ReactNode } from 'react';
import { GlassTargetContext, useGlassTargetState } from './blur-target-context';

/**
 * Wraps a screen's scrolling content (`GlassTarget`) and its glass chrome (`GlassSurface`), which sit
 * side by side, so the surfaces can reach the target. Android needs it to blur; web and iOS blur
 * whatever is behind a surface and ignore it.
 */
export const GlassProvider = ({ children }: { children: ReactNode }) => (
  <GlassTargetContext value={useGlassTargetState()}>{children}</GlassTargetContext>
);
