'use client';

import type { ReactNode } from 'react';
import { GlassProvider } from '@gymos/platform';
import { CommandPalette } from './command-palette';
import { FullViewportFrame } from './full-viewport-frame';
import { GestureRoot } from './gesture-root';
import { OldScreenFrame } from './old-screen-frame';
import { ShellFrame } from './shell-frame';
import { SHELL_CSS, SHELL_STYLE_HREF } from './shell-styles';
import { useAppShell } from './use-app-shell';

/**
 * The web coach shell (F6, ADR-0020: screens stay shared, only the shell splits). Native draws its own
 * tabs and stacks in `apps/mobile/app/(coach)/`. One frame for every signed-in route, with the Glass Deck
 * navigation mounted once above the screens (shared 9.3, 9.33): a Glass Deck screen owns the viewport
 * (ruling O210), an older screen sits in the content area with its top bar (`OldScreenFrame`).
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const s = useAppShell();
  return (
    <GestureRoot>
      <GlassProvider>
        <style href={SHELL_STYLE_HREF} precedence="default">
          {SHELL_CSS}
        </style>
        <ShellFrame>
          {s.chrome.fullViewport ? (
            <FullViewportFrame>{children}</FullViewportFrame>
          ) : (
            <OldScreenFrame s={s}>{children}</OldScreenFrame>
          )}
        </ShellFrame>
        {s.palette.open ? <CommandPalette onClose={s.palette.hide} /> : null}
      </GlassProvider>
    </GestureRoot>
  );
};
