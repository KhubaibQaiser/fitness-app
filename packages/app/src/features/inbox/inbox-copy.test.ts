import { describe, expect, it } from 'vitest';
import { INBOX_NOTIFICATION_TYPES, NOTIFICATION_TYPES, type Notification } from '@gymos/contracts';
import {
  inboxDaysBack,
  inboxEntries,
  inboxGroup,
  inboxNotice,
  inboxSay,
  inboxTime,
  type InboxNotice,
} from './inbox-copy';

// A fixed local noon, so day arithmetic does not depend on when the test runs.
const NOW = new Date(2026, 11, 9, 12, 25).getTime();
const MIN = 60_000;
const HOUR = 60 * MIN;
const daysAgo = (d: number, h = 12, m = 0) => new Date(2026, 11, 9 - d, h, m).getTime();

const note = (over: Partial<Notification> = {}): Notification => ({
  id: '01900000-0000-7000-8000-000000000001',
  type: 'RED_FLAG',
  priority: 'HIGH',
  payload: { clientName: 'Ayesha Khan' },
  deepLink: '/clients/c1',
  readAt: null,
  createdAt: new Date(NOW - 2 * HOUR).toISOString(),
  clientName: 'Ayesha Khan',
  overdueDays: null,
  ...over,
});

const view = (over: Partial<Notification> = {}): InboxNotice => {
  const v = inboxNotice(note(over), NOW);
  if (v === null) throw new Error('hidden');
  return v;
};

describe('inboxTime (5.5)', () => {
  it.each([
    [NOW - 20_000, 'Just now'],
    [NOW + 5 * MIN, 'Just now'],
    [NOW - 12 * MIN, '12 min ago'],
    [NOW - 2 * HOUR, '2 h ago'],
    [daysAgo(1, 23, 50), 'Yesterday'],
    [daysAgo(2), '2 d ago'],
    [daysAgo(6), '6 d ago'],
    [daysAgo(7), '2 Dec'],
  ])('%s reads %s', (ms, words) => expect(inboxTime(ms, NOW)).toBe(words));

  it('counts calendar days, not 24 h spans: 00:10 after 23:50 is 20 min ago, then yesterday', () => {
    const justAfter = new Date(2026, 11, 9, 0, 10).getTime();
    expect(inboxTime(daysAgo(1, 23, 50), justAfter)).toBe('20 min ago');
    expect(inboxDaysBack(daysAgo(1, 23, 50), justAfter)).toBe(1);
  });
});

describe('inboxGroup (5.4)', () => {
  it('splits by calendar day: today, 1 to 6 days back, earlier', () => {
    expect(inboxGroup(NOW - HOUR, NOW)).toBe('today');
    expect(inboxGroup(daysAgo(1), NOW)).toBe('week');
    expect(inboxGroup(daysAgo(6), NOW)).toBe('week');
    expect(inboxGroup(daysAgo(7), NOW)).toBe('earlier');
  });
});

describe('inboxNotice (5.5)', () => {
  it.each([null, 'unexpected', { allergen: 42 }])(
    'uses the general copy when a blocked plan has no named allergen (%j)',
    (violation) => {
      const blocked = view({ type: 'PLAN_NEEDS_REVIEW', payload: { violation } });
      expect(blocked.status).toBe('Plan blocked');
    },
  );

  it.each([
    [{ type: 'RED_FLAG' }, 'flag', 'flag', 'Red flag raised at check-in', 'Open client'],
    [
      { type: 'CHECKIN_OVERDUE', overdueDays: 1 },
      'overdue',
      'clock',
      'Check-in 1 day overdue',
      'Start check-in',
    ],
    [
      { type: 'CHECKIN_OVERDUE', overdueDays: 4, payload: { overdueDays: 3 } },
      'overdue',
      'clock',
      'Check-in 4 days overdue',
      'Start check-in',
    ],
    [
      { type: 'PLAN_NEEDS_REVIEW', payload: { violation: { allergen: 'tree_nut' } } },
      'overdue',
      'alert',
      'Plan blocked: tree nut restriction',
      'Review plan',
    ],
    [
      { type: 'OFF_TRACK', payload: { verdict: 'ADJUST_TARGETS' } },
      'overdue',
      'se',
      'Off track: targets need adjusting',
      'Open client',
    ],
    [
      { type: 'OFF_TRACK', payload: { verdict: 'ADHERENCE_FOCUS' } },
      'overdue',
      'se',
      'Off track: adherence needs focus',
      'Open client',
    ],
    [{ type: 'CHECKIN_DUE' }, 'draft', 'clock', 'Check-in due today', 'Start check-in'],
  ] as const)('%o', (over, family, icon, status, action) => {
    expect(view(over)).toMatchObject({ family, icon, status, action });
  });

  it('never falls back to the stale payload count, and never shows a negative one', () => {
    expect(view({ type: 'CHECKIN_OVERDUE', payload: { overdueDays: 3 } }).status).toBe(
      'Check-in overdue',
    );
    expect(view({ type: 'CHECKIN_OVERDUE', overdueDays: -2 }).status).toBe(
      'Check-in 0 days overdue',
    );
  });

  it('shows exactly the kinds the server counts (contracts INBOX_NOTIFICATION_TYPES)', () => {
    for (const type of NOTIFICATION_TYPES)
      expect(inboxNotice(note({ type }), NOW) !== null, type).toBe(
        (INBOX_NOTIFICATION_TYPES as readonly string[]).includes(type),
      );
  });

  it('hides kinds the Inbox does not show (11)', () => {
    for (const type of ['PLAN_PUBLISHED', 'MILESTONE', 'SYSTEM'] as const)
      expect(inboxNotice(note({ type }), NOW)).toBeNull();
  });

  it('names the row and the mark (9.1), "Unread. " only when unread', () => {
    const v = view();
    expect(v.label).toBe(
      `Ayesha Khan. Red flag raised at check-in. 2 h ago, ${v.full}. Unread. Open client.`,
    );
    expect(view({ readAt: new Date(NOW).toISOString() }).label).not.toContain('Unread');
    expect(v.markLabel).toBe('Mark as read: Ayesha Khan, Red flag raised at check-in');
    expect(v.full).toMatch(/^\d{1,2} [A-Z][a-z]{2}, \d{1,2}:\d{2} [ap]m$/);
  });

  it("takes the plan-blocked client's name from the list's join", () => {
    expect(view({ type: 'PLAN_NEEDS_REVIEW', payload: {}, clientName: 'Bilal Ahmed' }).name).toBe(
      'Bilal Ahmed',
    );
  });

  it('throws on a createdAt that breaks the contract', () => {
    expect(() => inboxNotice(note({ createdAt: '2026-12-09 10:00:00+00' }), NOW)).toThrow();
  });
});

describe('inboxEntries (5.4, 7.4)', () => {
  const a = view({ id: 'a', createdAt: new Date(NOW - HOUR).toISOString() });
  const b = view({
    id: 'b',
    createdAt: new Date(daysAgo(2)).toISOString(),
    readAt: new Date(NOW).toISOString(),
  });
  const c = view({ id: 'c', createdAt: new Date(daysAgo(9)).toISOString() });
  const d = view({ id: 'd', createdAt: new Date(NOW - 3 * HOUR).toISOString() });

  it('groups newest first, each group led by its label; "Needs action" keeps only unread', () => {
    const keys = (f: 'action' | 'all') =>
      inboxEntries([c, b, d, a], f, NOW).map((e) => (e.type === 'label' ? e.text : e.key));
    expect(keys('all')).toEqual(['Today', 'a', 'd', 'This week', 'b', 'Earlier', 'c']);
    expect(keys('action')).toEqual(['Today', 'a', 'd', 'Earlier', 'c']);
  });

  it('keeps a just-marked notice under "Needs action" until it leaves', () => {
    const read = { ...a, unread: false };
    expect(inboxEntries([read], 'action', NOW)).toEqual([]);
    expect(inboxEntries([read], 'action', NOW, new Set(['a']))).toHaveLength(2);
  });

  it('numbers rows in list order, labels not counted', () => {
    const rows = inboxEntries([a, b, c], 'all', NOW).flatMap((e) =>
      e.type === 'row' ? [e.index] : [],
    );
    expect(rows).toEqual([0, 1, 2]);
  });
});

describe('inboxSay (9.2)', () => {
  it('says counts in words', () => {
    expect(inboxSay.count(1)).toBe('1 notice.');
    expect(inboxSay.count(7)).toBe('7 notices.');
    expect(inboxSay.marked(3)).toBe('Marked as read. 3 unread.');
    expect(inboxSay.markedAll(1)).toBe('Marked as read. 0 unread.');
    expect(inboxSay.markedAll(4)).toBe('4 notices marked as read.');
  });
});
