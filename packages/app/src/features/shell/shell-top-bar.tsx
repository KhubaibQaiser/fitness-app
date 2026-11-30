'use client';

import type { ReactNode } from 'react';
import { GlassSurface } from '@gymos/platform';
import { Text, XStack, type GlassOverlay } from '@gymos/ui';
import { ClientName } from './client-name';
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
  title,
  clientId,
  crumbs,
  task,
  shortcut,
  onSearch,
  bell,
}: {
  overlay: GlassOverlay;
  /** Null: the client's own name. */
  title: string | null;
  clientId: string;
  crumbs: Crumb[];
  task: boolean;
  shortcut: string;
  onSearch: () => void;
  bell: ReactNode;
}) => (
  <GlassSurface
    surface="topBar"
    overlay={overlay}
    className="gymos-safe-top"
    role="banner"
    flexDirection="row"
    alignItems="center"
    gap="3"
    minHeight={56}
    paddingHorizontal="4"
    borderBottomWidth={1}
    borderBottomColor="borderSubtle"
    zIndex={10}
  >
    <XStack className="gymos-below-tablet" flex={1} alignItems="center" gap="1" minWidth={0}>
      {task && crumbs.length > 1 ? (
        <TaskCloseButton parentHref={crumbs[crumbs.length - 2]?.href ?? '/'} />
      ) : null}
      {title === null ? (
        <ClientName clientId={clientId} current />
      ) : (
        <Text fontSize={17} fontWeight="600" color="fgPrimary" numberOfLines={1}>
          {title}
        </Text>
      )}
    </XStack>
    <XStack className="gymos-from-tablet" flex={1} minWidth={0}>
      <ShellBreadcrumbs crumbs={crumbs} clientId={clientId} />
    </XStack>
    <PaletteSearchField shortcut={shortcut} onPress={onSearch} />
    {bell}
  </GlassSurface>
);
