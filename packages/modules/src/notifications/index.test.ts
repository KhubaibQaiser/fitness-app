import { DateTime } from 'luxon';
import { describe, expect, it } from 'vitest';
// The contracts package is not a dependency of modules: a relative read keeps the two lists honest.
import { INBOX_NOTIFICATION_TYPES as CONTRACT_TYPES } from '../../../contracts/src/types';
import { INBOX_NOTIFICATION_TYPES, overdueDaysOn } from './index';

describe('notifications', () => {
  it('shows the same kinds the contracts (and so the app) show', () => {
    expect([...INBOX_NOTIFICATION_TYPES].sort()).toEqual([...CONTRACT_TYPES].sort());
  });

  it('never counts a negative overdue span', () => {
    const now = DateTime.fromISO('2026-12-09T12:00:00', { zone: 'Asia/Karachi' });
    expect(overdueDaysOn('2026-12-12', 'Asia/Karachi', now)).toBe(0);
    expect(overdueDaysOn('2026-12-07', 'Asia/Karachi', now)).toBe(2);
  });
});
