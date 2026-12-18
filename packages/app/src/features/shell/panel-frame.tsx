'use client';

import { useId, type ReactNode } from 'react';
import { GlassTarget } from '@gymos/platform';
import { GlassDeckSky, YStack } from '@gymos/ui';
import { FrameTransition } from './frame-transition';
import { RouteTransition } from './route-transition';
import { OLD_PANEL_CLASS } from './shell-styles';
import { ShellTopBar } from './shell-top-bar';
import { useShellPalette } from './use-shell-palette';

/**
 * The frame of a screen that is not Glass Deck yet, drawn once by the `(coach)/(panel)` group layout (ADR-0028 W4-shell v2):
 * the sky behind the navigation, and the screen as it was on a plain canvas panel in the content area (from
 * x 248 from 1024; above the dock under it). The panel keeps the old top bar, without its bell: the title or
 * the breadcrumbs, Close on a task screen, and the search field. A route change inside the panel runs F4's view
 * transition around the content; the whole frame enters and leaves under `FrameTransition` (O400).
 *
 * The skip link targets this frame's own `main` by a `useId` id, not a fixed one: under Cache Components Next keeps
 * a route that was left in the document, hidden (`<Activity>`, Next `preserving-ui-state.md`), so a fixed id could
 * be in the page twice and the link would jump to the hidden one (ADR-0028 W4).
 */
export const PanelFrame = ({ children }: { children: ReactNode }) => {
  const palette = useShellPalette();
  const mainId = useId();
  return (
    <FrameTransition>
      <GlassDeckSky />
      <a href={`#${mainId}`} className="gymos-skip-link">
        Skip to main content
      </a>
      <YStack className={OLD_PANEL_CLASS} backgroundColor="bgCanvas" overflow="hidden">
        <ShellTopBar
          overlay={palette.open ? 'palette' : 'none'}
          shortcut={palette.shortcut}
          onSearch={palette.show}
        />
        <GlassTarget style={{ minHeight: 0 }}>
          <RouteTransition mainId={mainId}>{children}</RouteTransition>
        </GlassTarget>
      </YStack>
    </FrameTransition>
  );
};
