'use client';

import { ViewTransition, type ReactNode } from 'react';
import { GlassTarget } from '@gymos/platform';
import { GlassDeckSky, YStack } from '@gymos/ui';
import { OLD_PANEL_CLASS } from './shell-styles';
import { ShellTopBar } from './shell-top-bar';
import type { AppShellModel } from './use-app-shell';

/**
 * A screen that is not Glass Deck yet (Inbox, Tools, Account, a client's pages), inside the shell's frame:
 * the sky behind the navigation, and the screen as it was on a plain canvas panel in the content area (from
 * x 248 from 1024; above the dock under it). The panel keeps the old top bar, without its bell: the title or
 * the breadcrumbs, Close on a task screen, and the search field. A route change runs F4's view transition
 * around the content.
 */
export const OldScreenFrame = ({ s, children }: { s: AppShellModel; children: ReactNode }) => (
  <>
    <GlassDeckSky />
    <a href="#main" className="gymos-skip-link">
      Skip to main content
    </a>
    <YStack className={OLD_PANEL_CLASS} backgroundColor="bgCanvas" overflow="hidden">
      <ShellTopBar
        overlay={s.overlay}
        clientId={s.clientId}
        crumbs={s.crumbs}
        title={s.title}
        task={!s.chrome.allowMobileTabBar}
        shortcut={s.palette.shortcut}
        onSearch={s.palette.show}
      />
      <GlassTarget style={{ minHeight: 0 }}>
        <ViewTransition default={s.transition}>
          <YStack id="main" role="main" tabIndex={-1} flex={1} minHeight={0} overflow="hidden">
            {children}
          </YStack>
        </ViewTransition>
      </GlassTarget>
    </YStack>
  </>
);
