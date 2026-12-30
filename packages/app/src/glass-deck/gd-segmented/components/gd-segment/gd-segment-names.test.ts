import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  gdDockBadge: (n: number | undefined) => (n === undefined || n <= 0 ? null : String(n)),
  gdInboxName: (n: number | undefined) =>
    n === undefined || n <= 0 ? 'Inbox' : `Inbox, ${n} unread`,
}));

const { gdSegmentNames, gdSegmentStacked } = await import('./gd-segment-names');
const { gdDockItems } = await import('../../../gd-dock/gd-dock-items');

describe('an icon-only item in the compact sidebar', () => {
  const inbox = gdDockItems(3).find((item) => item.id === '/notifications') ?? {
    id: '',
    label: '',
    badge: undefined,
    name: undefined,
  };

  it('keeps its accessible name, the Inbox saying its count, and shows its label as the tooltip', () => {
    expect(gdSegmentNames(inbox.label, inbox.name, true)).toEqual({
      ariaLabel: 'Inbox, 3 unread',
      tip: 'Inbox',
    });
    expect(gdSegmentNames('Today', undefined, true)).toEqual({ ariaLabel: 'Today', tip: 'Today' });
  });

  it('keeps the Inbox badge, drawn on the icon', () => {
    expect(inbox.badge).toBe('3');
    expect(gdSegmentStacked('row', true)).toBe(true);
    expect(gdSegmentStacked('row', false)).toBe(false);
  });

  it('a labelled item sets no name of its own and no tooltip', () => {
    expect(gdSegmentNames('Today', undefined, false)).toEqual({
      ariaLabel: undefined,
      tip: undefined,
    });
  });
});
