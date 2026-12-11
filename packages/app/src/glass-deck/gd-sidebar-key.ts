import { GD_SIDEBAR_TOGGLE_KEY } from './gd-sidebar-toggle-name';

export type GdSidebarKey = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'isComposing' | 'defaultPrevented' | 'target'
>;

const isEditable = (target: EventTarget | null) => {
  const el = target as { tagName?: string; isContentEditable?: boolean } | null;
  return (
    el?.isContentEditable === true || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName ?? '')
  );
};

/** Whether a key press toggles the compact sidebar: "[" alone, not while typing in a field or composing. */
export const isGdSidebarToggleKey = (e: GdSidebarKey): boolean =>
  e.key === GD_SIDEBAR_TOGGLE_KEY &&
  !e.metaKey &&
  !e.ctrlKey &&
  !e.altKey &&
  !e.isComposing &&
  !e.defaultPrevented &&
  !isEditable(e.target);
