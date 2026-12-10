import { describe, expect, it } from 'vitest';
import { gdSidebarToggle } from './gd-sidebar-toggle-name';

describe('the sidebar toggle', () => {
  it('names what it will do and reports aria-expanded', () => {
    expect(gdSidebarToggle(false)).toEqual({ name: 'Collapse sidebar', expanded: true });
    expect(gdSidebarToggle(true)).toEqual({ name: 'Expand sidebar', expanded: false });
  });
});
