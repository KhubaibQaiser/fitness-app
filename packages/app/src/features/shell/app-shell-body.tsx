'use client';

import { Suspense, type ReactNode } from 'react';
import { GlassProvider } from '@gymos/platform';
import { GD_VARS_STYLE_HREF, glassDeckVarsCss } from '@gymos/ui';
import { CommandPalette } from './command-palette';
import { FullViewportFrame } from './full-viewport-frame';
import { GestureRoot } from './gesture-root';
import { OldScreenFrame } from './old-screen-frame';
import { ShellFrame } from './shell-frame';
import { SHELL_CSS, SHELL_STYLE_HREF } from './shell-styles';
import { ShownUrl } from './shown-url';
import { useAppShell } from './use-app-shell';

/**
 * The web coach shell's frame (F6, ADR-0020: screens stay shared, only the shell splits), drawn from the route
 * pattern `AppShell` hands down. Native draws its own
 * tabs and stacks in `apps/mobile/app/(coach)/`. One frame for every signed-in route, with the Glass Deck
 * navigation mounted once above the screens (shared 9.3, 9.33): a Glass Deck screen owns the viewport
 * (ruling O210), an older screen sits in the content area with its top bar (`OldScreenFrame`).
 */
export const AppShellBody = ({ children }: { children: ReactNode }) => {
  const s = useAppShell();
  return (
    <GestureRoot>
      <GlassProvider>
        <style href={SHELL_STYLE_HREF} precedence="default">
          {SHELL_CSS}
        </style>
        {/* The Glass Deck variables, keyed on the <html> theme class, in the static HTML of every coach route: on a
            `[clientId]` route the page's sky and glass (which also carry them) stream in after it. */}
        <style href={GD_VARS_STYLE_HREF} precedence="default">
          {glassDeckVarsCss()}
        </style>
        <ShellFrame>
          {s.chrome.fullViewport ? (
            <FullViewportFrame>{children}</FullViewportFrame>
          ) : (
            <OldScreenFrame s={s}>{children}</OldScreenFrame>
          )}
        </ShellFrame>
        {s.palette.open ? <CommandPalette onClose={s.palette.hide} /> : null}
        {/* Reads the URL, which a `[clientId]` route's static shell can't: a leaf under Suspense. */}
        <Suspense fallback={null}>
          <ShownUrl />
        </Suspense>
      </GlassProvider>
    </GestureRoot>
  );
};
