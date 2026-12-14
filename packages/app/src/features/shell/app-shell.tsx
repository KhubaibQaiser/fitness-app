'use client';

import { Suspense, type ReactNode } from 'react';
import { GlassProvider } from '@gymos/platform';
import { GlassDeckVarsStyle } from '@gymos/ui';
import { CommandPalette } from './command-palette';
import { GestureRoot } from './gesture-root';
import { ShellFrame } from './shell-frame';
import { ShellPaletteContext } from './shell-palette-context';
import { SHELL_CSS, SHELL_STYLE_HREF } from './shell-styles';
import { ShownUrl } from './shown-url';
import { usePaletteShortcut } from './use-command-palette';

/**
 * The web coach shell (F6, ADR-0020: screens stay shared, only the shell splits). Native draws its own tabs and
 * stacks in `apps/mobile/app/(coach)/`. One frame for every signed-in route, with the Glass Deck navigation
 * mounted once above the screens (shared 9.3, 9.33). The frame inside it is the route's group layout (ADR-0028
 * W4-shell v2, O362): `(coach)/(viewport)` draws a Glass Deck screen's `<main>` (ruling O210), `(coach)/(panel)`
 * the old panel with its top bar. Nothing here reads the URL while drawing, and nothing waits around `children`.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const palette = usePaletteShortcut();
  return (
    <GestureRoot>
      <GlassProvider>
        <style href={SHELL_STYLE_HREF} precedence="default">
          {SHELL_CSS}
        </style>
        {/* The Glass Deck variables, keyed on the <html> theme class, in the static HTML of every coach route: on a
            `[clientId]` route the page's sky and glass (which draw the same one sheet) stream in after it. */}
        <GlassDeckVarsStyle />
        <ShellPaletteContext value={palette}>
          <ShellFrame>{children}</ShellFrame>
        </ShellPaletteContext>
        {palette.open ? <CommandPalette onClose={palette.hide} /> : null}
        {/* Reads the URL, which a `[clientId]` route's static shell can't: a leaf under Suspense. */}
        <Suspense fallback={null}>
          <ShownUrl />
        </Suspense>
      </GlassProvider>
    </GestureRoot>
  );
};
