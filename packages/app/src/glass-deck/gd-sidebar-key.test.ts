import { describe, expect, it } from 'vitest';
import { isGdSidebarToggleKey, type GdSidebarKey } from './gd-sidebar-key';

const press = (over: Partial<GdSidebarKey>): GdSidebarKey => ({
  key: '[',
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  isComposing: false,
  defaultPrevented: false,
  target: null,
  ...over,
});

describe('the sidebar shortcut', () => {
  it('toggles on "[" alone', () => {
    expect(isGdSidebarToggleKey(press({}))).toBe(true);
  });
  it('ignores other keys, modifiers, composition and a claimed key', () => {
    expect(isGdSidebarToggleKey(press({ key: ']' }))).toBe(false);
    expect(isGdSidebarToggleKey(press({ metaKey: true }))).toBe(false);
    expect(isGdSidebarToggleKey(press({ ctrlKey: true }))).toBe(false);
    expect(isGdSidebarToggleKey(press({ isComposing: true }))).toBe(false);
    expect(isGdSidebarToggleKey(press({ defaultPrevented: true }))).toBe(false);
  });
  it('ignores a key typed in a field', () => {
    const field = (over: { tagName: string; isContentEditable?: boolean }) =>
      press({ target: Object.assign(new EventTarget(), over) });
    expect(isGdSidebarToggleKey(field({ tagName: 'INPUT' }))).toBe(false);
    expect(isGdSidebarToggleKey(field({ tagName: 'TEXTAREA' }))).toBe(false);
    expect(isGdSidebarToggleKey(field({ tagName: 'DIV', isContentEditable: true }))).toBe(false);
    expect(isGdSidebarToggleKey(field({ tagName: 'BUTTON' }))).toBe(true);
  });
});
