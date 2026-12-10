import { describe, expect, it, vi } from 'vitest';

// The real words of the count (shared 9.3), without the kit's React Native parts.
vi.mock('@gymos/ui', () => ({
  gdDockBadge: (n: number | undefined) =>
    n === undefined || n <= 0 ? null : n > 99 ? '99+' : String(n),
  gdInboxName: (n: number | undefined) =>
    n === undefined || n <= 0
      ? 'Inbox'
      : n > 99
        ? 'Inbox, more than 99 unread'
        : `Inbox, ${n} unread`,
}));

const { GD_DOCK_ITEMS, gdDockActive, gdDockItems } = await import('./gd-dock-items');

describe('the dock (shared 9.3, O261, O262)', () => {
  it('has five places in order, each going to its route', () => {
    expect(GD_DOCK_ITEMS.map((i) => [i.id, i.label, i.icon])).toEqual([
      ['/', 'Today', 'today'],
      ['/clients', 'Clients', 'users'],
      ['/notifications', 'Inbox', 'inbox'],
      ['/tools', 'Tools', 'tools'],
      ['/settings', 'Account', 'user'],
    ]);
  });
  it('only Inbox carries the count, and its name says it', () => {
    const items = gdDockItems(3);
    expect(items.map((i) => ('badge' in i ? i.badge : 'none'))).toEqual([
      'none',
      'none',
      '3',
      'none',
      'none',
    ]);
    expect(items[2]).toMatchObject({ name: 'Inbox, 3 unread' });
  });
  it('above 99 it reads "99+"; at 0, and while the pulse has not answered, there is no badge', () => {
    expect(gdDockItems(120)[2]).toMatchObject({ badge: '99+', name: 'Inbox, more than 99 unread' });
    expect(gdDockItems(0)[2]).toMatchObject({ badge: null, name: 'Inbox' });
    expect(gdDockItems(undefined)[2]).toMatchObject({ badge: null, name: 'Inbox' });
  });
});

describe('the current item, from the route (PR 391 fix round 1)', () => {
  it.each([
    ['/', '/'],
    ['/notifications', '/notifications'],
    ['/tools', '/tools'],
    ['/tools/targets', '/tools'],
    ['/settings', '/settings'],
    ['/settings/meal-planner', '/settings'],
    ['/clients', '/clients'],
    ['/clients/new', '/clients'],
    ['/clients/c1', '/clients'],
    ['/clients/c1/check-ins/k1', '/clients'],
  ])('%s is under %s', (pathname, item) => {
    expect(gdDockActive(pathname)).toBe(item);
  });
  it('a route that is none of the five has no current item (the signed-in 404)', () => {
    expect(gdDockActive('/nowhere')).toBeNull();
    expect(gdDockActive('/toolshed')).toBeNull();
  });
});
