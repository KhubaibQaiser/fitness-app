'use client';

import { setSidebarCompact, useSidebarCompactPreference } from '@gymos/platform';
import { gdContentStart } from '@gymos/ui';
import { markSidebarMoved, useGdSidebarMoved } from './gd-sidebar-moved';
import { gdSidebarToggle } from './gd-sidebar-toggle/gd-sidebar-toggle-name';
import { useGdSidebar } from './use-gd-sidebar';

/**
 * The sidebar's compact state (9.33): the device's stored choice, in force only while the sidebar is drawn
 * (from 1024 on web). The stored value is read after mount, so the server render and hydration are full.
 */
export const useGdSidebarCompact = () => {
  const sidebar = useGdSidebar();
  const stored = useSidebarCompactPreference();
  const compact = sidebar && stored;
  const moved = useGdSidebarMoved();
  const toggle = () => {
    markSidebarMoved();
    setSidebarCompact(!stored);
  };
  return { compact, moved, toggle, ...gdSidebarToggle(compact) };
};

/** Where the content starts: 248, or 96 beside the compact sidebar. Every desktop layout reads this. */
export const useGdContentStart = (): number => gdContentStart(useGdSidebarCompact().compact);
