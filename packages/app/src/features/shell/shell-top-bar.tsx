'use client';

import { GlassSurface } from '@gymos/platform';
import { Text, XStack, YStack, type GlassOverlay } from '@gymos/ui';
import { ClientName } from './client-name';
import { PaletteSearchField } from './palette-search-field';
import { RouteIds } from './route-ids';
import type { Crumb } from './route-map';
import { ShellBreadcrumbs } from './shell-breadcrumbs';
import { TOP_BAR_MIN_HEIGHT } from './shell-styles';
import { TaskCloseButton } from './task-close-button';

// The mock's top-bar title: the title role on a read screen, the headline role on a task.
const titleText = (task: boolean) =>
  ({
    flex: 1,
    color: 'fgPrimary',
    fontWeight: '600',
    fontSize: task ? 'headline' : 'title',
    lineHeight: task ? 'headline' : 'title',
    numberOfLines: 1,
  }) as const;

/**
 * The glass top bar of a screen that is not Glass Deck yet (F6 requirements 1 and 2), at the top of its
 * panel. From 744 px: breadcrumbs and the search field. Below: the screen's title and Close on a task
 * screen. The bell is gone: the navigation's Inbox item carries the count (shared 9.3).
 */
export const ShellTopBar = ({
  overlay,
  crumbs,
  title,
  task,
  shortcut,
  onSearch,
}: {
  overlay: GlassOverlay;
  /** The route pattern's crumbs; their `[clientId]` is filled in from the URL. */
  crumbs: Crumb[];
  /** The route's label; null is the client the route is about. */
  title: string | null | undefined;
  task: boolean;
  shortcut: string;
  onSearch: () => void;
}) => (
  // Over the content, which scrolls under it (AppScreen's top spacer).
  <GlassSurface
    surface="topBar"
    overlay={overlay}
    role="banner"
    // Phones: the shell's CSS drops this glass when a pinned header carries it for both (shell-styles.ts).
    data-top-bar
    position="absolute"
    top={0}
    start={0}
    end={0}
    borderBottomWidth={1}
    // `glass.edge`, the glass's outer hairline (tokens.md §9): darker than the bar in dark, as the mocks draw
    // under it. `border.subtle` is a surface's line and reads lighter than the dark bar.
    borderBottomColor="glassEdge"
    zIndex={10}
  >
    {/* GlassSurface owns its class name (F3), so the inset sits on a spacer inside it. */}
    <YStack className="gymos-safe-top" />
    {/* In px from the mocks: phones `.wtop` gap 4, padding 0 8 0 16; from 744 px `.tbar` gap 16, 0 16 0 24. */}
    <XStack
      alignItems="center"
      gap="4px tablet:16px desktop:16px"
      minHeight={TOP_BAR_MIN_HEIGHT}
      paddingStart="16px tablet:24px desktop:24px"
      paddingEnd="8px tablet:16px desktop:16px"
    >
      {/* The ids (crumb hrefs, the client's name) come from the URL, in a leaf (ADR-0028 W4-shell). */}
      <RouteIds
        crumbs={crumbs}
        draw={(ids, id) => (
          <>
            {/* Phones: the screen's title as the mock draws it, a headline beside Close on a task (N3). */}
            <XStack
              className="gymos-below-tablet"
              flex={1}
              alignItems="center"
              minWidth={0}
              gap="1"
            >
              {task && ids.length > 1 ? (
                <TaskCloseButton parentHref={ids[ids.length - 2]?.href ?? '/'} />
              ) : null}
              {title === null ? (
                <ClientName clientId={id} {...titleText(task)} />
              ) : title ? (
                <Text {...titleText(task)}>{title}</Text>
              ) : null}
            </XStack>
            <XStack className="gymos-from-tablet" flex={1} minWidth={0}>
              <ShellBreadcrumbs crumbs={ids} clientId={id} />
            </XStack>
          </>
        )}
      />
      <PaletteSearchField shortcut={shortcut} onPress={onSearch} />
    </XStack>
  </GlassSurface>
);
