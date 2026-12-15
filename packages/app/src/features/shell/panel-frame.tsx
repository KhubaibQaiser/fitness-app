'use client';

import type { ReactNode } from 'react';
import { GlassTarget } from '@gymos/platform';
import { GlassDeckSky, YStack } from '@gymos/ui';
import { RouteTransition } from './route-transition';
import { OLD_PANEL_CLASS } from './shell-styles';
import { ShellTopBar } from './shell-top-bar';
import { useShellPalette } from './use-shell-palette';

/**
 * The frame of a screen that is not Glass Deck yet, drawn by each `(coach)/(panel)` subtree's layout (ADR-0028 W4-shell v2):
 * the sky behind the navigation, and the screen as it was on a plain canvas panel in the content area (from
 * x 248 from 1024; above the dock under it). The panel keeps the old top bar, without its bell: the title or
 * the breadcrumbs, Close on a task screen, and the search field. A route change runs F4's view transition
 * around the content.
 */
export const PanelFrame = ({ children }: { children: ReactNode }) => {
  const palette = useShellPalette();
  return (
    <>
      <GlassDeckSky />
      <a href="#main" className="gymos-skip-link">
        Skip to main content
      </a>
      <YStack className={OLD_PANEL_CLASS} backgroundColor="bgCanvas" overflow="hidden">
        <ShellTopBar
          overlay={palette.open ? 'palette' : 'none'}
          shortcut={palette.shortcut}
          onSearch={palette.show}
        />
        <GlassTarget style={{ minHeight: 0 }}>
          <RouteTransition>{children}</RouteTransition>
        </GlassTarget>
      </YStack>
    </>
  );
};
