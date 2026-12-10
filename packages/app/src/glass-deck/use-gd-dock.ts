'use client';

import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from '@gymos/platform';
import {
  GD_COMPACT_MIN_PX,
  GD_DOCK,
  gdDockEntranceFrom,
  gdDockPlace,
  GLASS_DECK_COLORS,
  useGlassDeckMode,
  useReducedMotion,
  type GdSegmentedVariant,
} from '@gymos/ui';
import { usePulse } from '../api';
import { useGdDockAway } from './gd-dock-hold';
import { gdDockItems } from './gd-dock-items';
import { useGdSidebar } from './use-gd-sidebar';
import { useGdSidebarCompact } from './use-gd-sidebar-compact';

/**
 * The dock's place from the window and the safe area (9.3, 9.33), the segmented variant it takes, where it
 * enters from, and its items with the Inbox count: every unread notice, from the pulse the shell already
 * polls (another mount shares the query). A pending or failed pulse shows no count.
 */
export const useGdDock = () => {
  const { width } = useWindowDimensions();
  // Where there is no sidebar (native, at any width) the dock keeps its phone place.
  const place = gdDockPlace(
    useGdSidebar() ? width : Math.min(width, GD_COMPACT_MIN_PX - 1),
    useSafeAreaInsets().bottom,
  );
  const { compact, moved } = useGdSidebarCompact();
  const reduced = useReducedMotion();
  const variant: GdSegmentedVariant = place.layout === 'phone' ? 'dockPhone' : 'sidebar';
  const mode = useGlassDeckMode();
  const pulse = usePulse();
  const unread = pulse.isError ? undefined : pulse.data?.pulse.unreadCount;
  // Sent away on the phone while a form is open (check-in 5.23): the screen's stylesheet moves it out.
  const away = useGdDockAway() && place.layout !== 'sidebar';
  return {
    away,
    compact,
    moved: moved && !reduced,
    place:
      place.layout === 'sidebar' && compact
        ? { ...place, width: GD_DOCK.sidebar.compactWidth }
        : place,
    variant,
    from: gdDockEntranceFrom(place.layout),
    items: gdDockItems(unread),
    c: GLASS_DECK_COLORS[mode],
    mode,
  };
};
