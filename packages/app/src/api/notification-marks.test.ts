import { describe, expect, it } from 'vitest';
import type { Notification } from '@gymos/contracts';
import { markNotices, unmarkNotices } from './notification-marks';
import type { PulseSnapshot } from './pulse';

const AT = '2026-12-09T12:00:00.000Z';
const n = (id: string, readAt: string | null = null): Notification => ({
  id,
  type: 'RED_FLAG',
  priority: 'HIGH',
  payload: {},
  deepLink: null,
  readAt,
  createdAt: AT,
  clientName: 'A',
  overdueDays: null,
});
const pulse = (unreadCount: number): PulseSnapshot => ({
  pulse: {
    scope: 'mine',
    unreadCount,
    counts: { redFlags: 0, plansBlocked: 0, overdue: 0, dueToday: 0, drafts: 0, intakeDrafts: 0 },
    etag: '"a"',
  },
  changedAt: 0,
});

describe('markNotices', () => {
  it('marks one unread notice and lowers the pulse count by one', () => {
    const out = markNotices({ items: [n('a'), n('b')] }, pulse(5), { id: 'a' }, AT);
    expect(out.list?.items.map((i) => i.readAt)).toEqual([AT, null]);
    expect(out.pulse?.pulse.unreadCount).toBe(4);
  });
  it('leaves the count alone when the notice was already read', () => {
    const out = markNotices({ items: [n('a', AT)] }, pulse(2), { id: 'a' }, AT);
    expect(out.pulse?.pulse.unreadCount).toBe(2);
  });
  it('marks every notice and sets the count to 0 for "mark all", older unread included', () => {
    const out = markNotices({ items: [n('a'), n('b', AT)] }, pulse(60), 'all', AT);
    expect(out.list?.items.every((i) => i.readAt !== null)).toBe(true);
    expect(out.pulse?.pulse.unreadCount).toBe(0);
  });
  it('passes through what is not cached', () => {
    expect(markNotices(undefined, undefined, { id: 'a' }, AT)).toEqual({
      list: undefined,
      pulse: undefined,
    });
  });
});

describe('unmarkNotices', () => {
  it('puts back only the failed id and raises the count by one', () => {
    const out = unmarkNotices({ items: [n('a', AT), n('b', AT)] }, pulse(3), new Set(['a']));
    expect(out.list?.items.map((i) => i.readAt)).toEqual([null, AT]);
    expect(out.pulse?.pulse.unreadCount).toBe(4);
  });
  it('leaves the count alone for an id that is still unread', () => {
    expect(
      unmarkNotices({ items: [n('a')] }, pulse(3), new Set(['a'])).pulse?.pulse.unreadCount,
    ).toBe(3);
  });
});
