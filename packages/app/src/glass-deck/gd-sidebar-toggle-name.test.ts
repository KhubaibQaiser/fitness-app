import { describe, expect, it } from 'vitest';
import { gdSidebarToggle } from './gd-sidebar-toggle-name';

describe('the sidebar toggle', () => {
  it('names what it will do, reports aria-expanded and shows the key in its tooltip', () => {
    expect(gdSidebarToggle(false)).toEqual({
      name: 'Collapse sidebar',
      expanded: true,
      tip: 'Collapse sidebar ([)',
    });
    expect(gdSidebarToggle(true)).toEqual({
      name: 'Expand sidebar',
      expanded: false,
      tip: 'Expand sidebar ([)',
    });
  });
});
