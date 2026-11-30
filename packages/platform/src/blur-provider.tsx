'use client';

import type { ReactNode } from 'react';
import { GlassTargetContext, useGlassTargetState } from './blur-target-context';

/**
 * Wraps a screen's scrolling content (`GlassTarget`) and its glass chrome (`GlassSurface`), which sit
 * side by side, so the surfaces can reach the target. One provider holds one target: a second
 * `GlassTarget` attaching while one is mounted throws, so nest a provider per scrolling area.
 * `GlassTarget` needs a provider on every platform; Android needs it to blur, while web and iOS blur
 * whatever is behind a surface.
 */
export const GlassProvider = ({ children }: { children: ReactNode }) => (
  <GlassTargetContext value={useGlassTargetState()}>{children}</GlassTargetContext>
);
