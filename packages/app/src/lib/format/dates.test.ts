import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as DatesModule from './dates';

type Dates = typeof DatesModule;
const NBSP = ' ';
const initialTz = process.env.TZ;

function expectLeapDayParity(f: Dates): void {
  expect(f.calendarDateOf('2024-02-29')?.toISOString()).toBe('2024-02-29T00:00:00.000Z');
  expect(f.formatDateWithYear('2024-02-29')).toBe('29 Feb 2024');
  expect(f.calendarDateOf('2026-02-29')).toBeNull();
  expect(() => f.formatDateWithYear('2026-02-29')).toThrow('Not a calendar date: "2026-02-29"');
}

// The formatters hoist their Intl instances, which read the zone when the module loads, so each zone
// gets a fresh copy of the module.
describe.each(['Asia/Karachi', 'UTC'])('date formatters under TZ=%s', (tz) => {
  let f: Dates;
  beforeAll(async () => {
    process.env.TZ = tz;
    vi.resetModules();
    f = await import('./dates');
  });
  afterAll(() => {
    process.env.TZ = initialTz;
  });

  it('runs in the zone it names', () => {
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz);
  });

  it('formats a calendar date with no time-zone shift (bug 4)', () => {
    expect(f.formatDate('2026-08-06')).toBe('6 Aug');
    expect(f.formatDate('2026-07-30')).toBe('30 Jul');
    expect(f.formatWeekdayDate('2026-07-30')).toBe('Thu 30 Jul');
    expect(f.formatDateWithYear('2027-01-24')).toBe('24 Jan 2027');
  });

  it('accepts leap days only in leap years', () => {
    expectLeapDayParity(f);
  });

  it("adds the year only when it is not today's year (the chart axis, O313)", () => {
    expect(f.formatShortDate('2026-11-04', '2026-12-10')).toBe('4 Nov');
    expect(f.formatShortDate('2025-11-04', '2026-12-10')).toBe('4 Nov 2025');
    expect(f.formatShortDate('2026-12-31', '2027-01-02')).toBe('31 Dec 2026');
    expect(() => f.formatShortDate('2026-11-04', 'today')).toThrow();
  });

  it('prints three-letter September, not ICU\'s "Sept"', () => {
    expect(f.formatDate('2026-09-16')).toBe('16 Sep');
    expect(f.formatWeekdayDate('2026-09-16')).toBe('Wed 16 Sep');
    expect(f.formatDateWithYear('2026-09-16')).toBe('16 Sep 2026');
  });

  it('formats an instant in the device zone', () => {
    // 17:48 UTC is 22:48 in Karachi (UTC+5).
    const instant = '2026-08-06T17:48:12.345Z';
    expect(f.formatTime(instant)).toBe(tz === 'UTC' ? `5:48${NBSP}pm` : `10:48${NBSP}pm`);
    expect(f.formatDate('2026-08-06T21:30:00Z')).toBe(tz === 'UTC' ? '6 Aug' : '7 Aug');
    expect(f.formatTime('2026-08-06T00:05:00+05:00')).toBe(
      tz === 'UTC' ? `7:05${NBSP}pm` : `12:05${NBSP}am`,
    );
  });

  it('counts calendar days on the device calendar', () => {
    const now = new Date('2026-11-23T12:00:00Z');
    expect(f.formatDateAgo('2026-08-06', now)).toBe(`6 Aug · 109${NBSP}d ago`);
    expect(f.formatDaysAgo('2026-11-23', now)).toBe('today');
    expect(f.formatDaysAgo('2026-11-26', now)).toBe(`in 3${NBSP}d`);
    expect(f.daysAgo('2026-11-22', now)).toBe(1);
  });

  it('a calendar date reads the same day just before and after local midnight', () => {
    // 23:30 on 22 Nov in Karachi is 18:30 UTC; 00:30 on 23 Nov in Karachi is 19:30 UTC on 22 Nov.
    const beforeMidnight = new Date('2026-11-22T18:30:00Z');
    const afterMidnight = new Date('2026-11-22T19:30:00Z');
    expect(f.daysAgo('2026-11-22', beforeMidnight)).toBe(0);
    expect(f.daysAgo('2026-11-22', afterMidnight)).toBe(tz === 'UTC' ? 0 : 1);
  });

  it('gives relative time for instants', () => {
    const now = new Date('2026-11-23T12:00:00Z');
    expect(f.formatRelativeTime('2026-11-23T11:59:40Z', now)).toBe('just now');
    expect(f.formatRelativeTime('2026-11-23T11:55:00Z', now)).toBe(`5${NBSP}min ago`);
    expect(f.formatRelativeTime('2026-11-23T09:00:00Z', now)).toBe(`3${NBSP}h ago`);
    expect(f.formatRelativeTime('2026-11-20T12:00:00Z', now)).toBe(`3${NBSP}d ago`);
    expect(f.formatRelativeTime('2026-11-23T12:10:00Z', now)).toBe(`in 10${NBSP}min`);
  });

  it('throws on anything that is not a calendar date or an instant with an offset', () => {
    for (const bad of [
      '2026-02-30',
      '2026-13-01',
      '06/08/2026',
      '2026-08-06T17:48:12',
      '2026-08-06 17:48:12Z',
      '',
    ]) {
      expect(() => f.formatDate(bad), bad).toThrow();
    }
    expect(() => f.formatTime('2026-08-06')).toThrow(/no time/);
  });
});

// Hermes on iOS labels every part a literal and prints "PM" after a narrow no-break space
// (features/notifications/alert-time.ts); the formatters must not depend on part types (review B2).
describe.each(['Asia/Karachi', 'UTC'])('date formatters on a Hermes-like Intl, TZ=%s', (tz) => {
  const RealDateTimeFormat = Intl.DateTimeFormat;
  class HermesLike extends RealDateTimeFormat {
    override format(date?: Date | number): string {
      return super.format(date).replace(/\s(am|pm)$/i, (_, p: string) => ` ${p.toUpperCase()}`);
    }
    override formatToParts(date?: Date | number): Intl.DateTimeFormatPart[] {
      return [{ type: 'literal', value: this.format(date) }];
    }
  }
  let f: Dates;
  beforeAll(async () => {
    process.env.TZ = tz;
    Intl.DateTimeFormat = new Proxy(RealDateTimeFormat, {
      construct(_target, args: ConstructorParameters<typeof Intl.DateTimeFormat>) {
        return new HermesLike(...args);
      },
    });
    vi.resetModules();
    f = await import('./dates');
  });
  afterAll(() => {
    Intl.DateTimeFormat = RealDateTimeFormat;
    process.env.TZ = initialTz;
  });

  it('accepts leap days only in leap years', () => {
    expectLeapDayParity(f);
  });

  it('gives the same text', () => {
    expect(f.formatDate('2026-09-16')).toBe('16 Sep');
    expect(f.formatWeekdayDate('2026-07-30')).toBe('Thu 30 Jul');
    expect(f.formatDateWithYear('2027-01-24')).toBe('24 Jan 2027');
    expect(f.formatTime('2026-08-06T17:48:12.345Z')).toBe(
      tz === 'UTC' ? `5:48${NBSP}pm` : `10:48${NBSP}pm`,
    );
  });
});
