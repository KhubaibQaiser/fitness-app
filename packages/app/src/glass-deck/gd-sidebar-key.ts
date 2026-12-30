import { GD_SIDEBAR_TOGGLE_KEY } from './gd-sidebar-toggle/gd-sidebar-toggle-name';

export type GdSidebarKey = Pick<
  KeyboardEvent,
  'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'isComposing' | 'defaultPrevented' | 'target'
>;

const isEditable = (target: EventTarget | null) => {
  if (target === null) return false;
  if (Reflect.get(target, 'isContentEditable') === true) return true;
  const tagName: unknown = Reflect.get(target, 'tagName');
  return typeof tagName === 'string' && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tagName);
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
