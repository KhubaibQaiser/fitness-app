'use client';

import type { ReactNode } from 'react';
import { AppShellBody } from './app-shell-body';
import { ShellPatternRoot } from './shell-pattern-root';

/**
 * The web coach shell. `chrome` is the `@chrome` slot of `app/(coach)/`, whose page for the URL names its route
 * pattern; the frame (dock item, Glass Deck or old frame, title, crumbs) is drawn from that pattern, so every
 * coach route has the shell in its static HTML, `[clientId]` routes included (ADR-0028 W4-shell).
 */
export const AppShell = ({ chrome, children }: { chrome: ReactNode; children: ReactNode }) => (
  <ShellPatternRoot chrome={chrome}>
    <AppShellBody>{children}</AppShellBody>
  </ShellPatternRoot>
);
