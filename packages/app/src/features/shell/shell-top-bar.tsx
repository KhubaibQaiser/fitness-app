'use client';

import type { ReactNode } from 'react';
import { GlassSurface } from '@gymos/platform';
import { XStack, YStack, type GlassOverlay } from '@gymos/ui';
import { PaletteSearchField } from './palette-search-field';
import type { Crumb } from './route-map';
import { ShellBreadcrumbs } from './shell-breadcrumbs';
import { TaskCloseButton } from './task-close-button';

/**
 * The glass top bar (F6 requirements 1 and 2). From 744 px: breadcrumbs, the search field and the bell.
 * Below: the screen's title, Close on a task screen, and the bell on Today only.
 */
export const ShellTopBar = ({
  overlay,
  clientId,
  crumbs,
  task,
  shortcut,
  onSearch,
  bell,
}: {
  overlay: GlassOverlay;
  clientId: string;
  crumbs: Crumb[];
  task: boolean;
  shortcut: string;
  onSearch: () => void;
  bell: ReactNode;
}) => (
  // Over the content, which scrolls under it (AppScreen's top spacer).
  <GlassSurface
    surface="topBar"
    overlay={overlay}
    role="banner"
    position="absolute"
    top={0}
    start={0}
    end={0}
    borderBottomWidth={1}
    borderBottomColor="borderSubtle"
    zIndex={10}
  >
    {/* GlassSurface owns its class name (F3), so the inset sits on a spacer inside it. */}
    <YStack className="gymos-safe-top" />
    <XStack alignItems="center" gap="3" minHeight={56} paddingHorizontal="4">
      {/* Phones: no title here, because every screen still draws its own page header. */}
      <XStack className="gymos-below-tablet" flex={1} alignItems="center" minWidth={0}>
        {task && crumbs.length > 1 ? (
          <TaskCloseButton parentHref={crumbs[crumbs.length - 2]?.href ?? '/'} />
        ) : null}
      </XStack>
      <XStack className="gymos-from-tablet" flex={1} minWidth={0}>
        <ShellBreadcrumbs crumbs={crumbs} clientId={clientId} />
      </XStack>
      <PaletteSearchField shortcut={shortcut} onPress={onSearch} />
      {bell}
    </XStack>
  </GlassSurface>
);
