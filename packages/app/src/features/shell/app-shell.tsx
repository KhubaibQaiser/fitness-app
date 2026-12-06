'use client';

import { ViewTransition, type ReactNode } from 'react';
import { GlassProvider, GlassTarget } from '@gymos/platform';
import { XStack, YStack } from '@gymos/ui';
import { CommandPalette } from './command-palette';
import { FullViewportFrame } from './full-viewport-frame';
import { GestureRoot } from './gesture-root';
import { ShellBell } from './shell-bell';
import { SideNav } from './shell-sidebar';
import { SHELL_CSS, SHELL_STYLE_HREF } from './shell-styles';
import { MobileTabBar } from './shell-tab-bar';
import { ShellTopBar } from './shell-top-bar';
import { useAppShell } from './use-app-shell';

/**
 * The web coach shell (F6, ADR-0020: screens stay shared, only the shell splits). Native draws its own
 * tabs and stacks in `apps/mobile/app/(coach)/`. CSS picks the bar or the sidebar (`shell-layout.ts`), so
 * the server HTML and the client agree; a route change runs F4's view transition around the content.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const s = useAppShell();
  const { pathname, activeHref, allowMobileTabBar, fullViewport } = s.chrome;
  // A Glass Deck screen owns the viewport: none of the old bars (ruling O210; no route opts in yet).
  if (fullViewport)
    return (
      <GestureRoot>
        <FullViewportFrame>{children}</FullViewportFrame>
      </GestureRoot>
    );
  return (
    <GestureRoot>
      <GlassProvider>
        <style href={SHELL_STYLE_HREF} precedence="default">
          {SHELL_CSS}
        </style>
        <XStack height="100dvh" width="100%" backgroundColor="bgCanvas">
          <a href="#main" className="gymos-skip-link">
            Skip to main content
          </a>
          <SideNav activeHref={activeHref} name={s.coachName} />
          <YStack flex={1} minWidth={0} minHeight={0} position="relative">
            <ShellTopBar
              overlay={s.overlay}
              clientId={s.clientId}
              crumbs={s.crumbs}
              title={s.title}
              task={!allowMobileTabBar}
              shortcut={s.palette.shortcut}
              onSearch={s.palette.show}
              bell={<ShellBell onToday={pathname === '/'} {...s.bell} />}
            />
            <GlassTarget style={{ minHeight: 0 }}>
              <ViewTransition default={s.transition}>
                <YStack
                  id="main"
                  role="main"
                  tabIndex={-1}
                  flex={1}
                  minHeight={0}
                  overflow="hidden"
                >
                  {children}
                </YStack>
              </ViewTransition>
            </GlassTarget>
            {allowMobileTabBar ? (
              <MobileTabBar activeHref={activeHref} overlay={s.overlay} />
            ) : null}
          </YStack>
          {s.palette.open ? <CommandPalette onClose={s.palette.hide} /> : null}
        </XStack>
      </GlassProvider>
    </GestureRoot>
  );
};
