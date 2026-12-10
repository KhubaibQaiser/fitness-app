import { describe, expect, it } from 'vitest';
import type { RosterRow } from '@gymos/contracts';
import { CLIENTS_CARD_WEIGH_INS_FAILED, clientsCardView } from './clients-card-copy';

const TODAY = '2026-12-09';
const EIGHT = [83.1, 82.6, 82.4, 81.9, 81.2, 80.8, 80.3, 80];

const row = (code: string | null, over: Partial<RosterRow> = {}): RosterRow => ({
  id: 'c1',
  name: 'Demo client 1',
  goalPreset: 'LOSE',
  status: {
    code,
    needsAttention: code === 'RED_FLAG' || code === 'CHECKIN_OVERDUE' || code === 'OFF_TRACK',
    daysOverdue: code === 'CHECKIN_OVERDUE' ? 19 : null,
  },
  lastCheckInOn: '2026-12-06',
  lastAdherence: 2,
  nextDueOn: code === 'CHECKIN_OVERDUE' ? '2026-11-20' : '2026-12-13',
  weightKg: 80,
  weightChangeKg: -3.1,
  plan: { status: 'PUBLISHED', version: 2 },
  ...over,
});

describe('clientsCardView: strip and sentence per status (design 5.5)', () => {
  it.each([
    [
      'RED_FLAG',
      'flag',
      'Red flag',
      'flag',
      'flag',
      'A check-in raised a red flag. Open the client to review it.',
    ],
    [
      'CHECKIN_OVERDUE',
      'clock',
      'Check-in overdue',
      'over',
      'overdue',
      'The check-in has not been started.',
    ],
    ['OFF_TRACK', 'se', 'Off track', 'over', 'overdue', 'Progress is off track for the goal.'],
    ['CHECKIN_DUE', 'clock', 'Check-in due', 'draft', 'draft', 'A check-in is due today.'],
    [
      'NEW_CLIENT',
      null,
      'New client',
      'draft',
      'draft',
      'No check-in yet. The first is due Sun 13 Dec.',
    ],
    [null, 'check', 'On track', 'ink2', 'clear', 'Nothing is waiting.'],
  ] as const)('%s', (code, icon, label, color, family, sentence) => {
    const view = clientsCardView(row(code), TODAY, EIGHT);
    expect(view.strip).toEqual({ icon, label, color, family });
    expect(view.sentence).toBe(sentence);
  });

  it('says "Long overdue." first past 30 days', () => {
    const late = row('CHECKIN_OVERDUE');
    const at = (days: number) =>
      clientsCardView(
        { ...late, status: { code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: days } },
        TODAY,
        EIGHT,
      ).sentence;
    expect(at(30)).toBe('The check-in has not been started.');
    expect(at(31)).toBe('Long overdue. The check-in has not been started.');
  });

  it("words a new client's first check-in in sentence case", () => {
    expect(
      clientsCardView(row('NEW_CLIENT', { nextDueOn: '2026-12-10' }), TODAY, []).sentence,
    ).toBe('No check-in yet. The first is due tomorrow.');
  });
});

describe('clientsCardView: the figure row (design 5.5, as built O200)', () => {
  it('overdue: the days, "day" or "days", since the due date', () => {
    expect(clientsCardView(row('CHECKIN_OVERDUE'), TODAY, EIGHT).figure).toEqual({
      num: '19',
      unit: 'days',
      caption: 'since Fri 20 Nov',
    });
    const one = row('CHECKIN_OVERDUE', {
      status: { code: 'CHECKIN_OVERDUE', needsAttention: true, daysOverdue: 1 },
      nextDueOn: '2026-12-08',
    });
    expect(clientsCardView(one, TODAY, EIGHT).figure).toEqual({
      num: '1',
      unit: 'day',
      caption: 'since yesterday',
    });
  });

  it('others: the weight to one decimal with the change since the goal began (U+2212 minus)', () => {
    expect(clientsCardView(row('RED_FLAG'), TODAY, EIGHT).figure).toEqual({
      num: '80.0',
      unit: 'kg',
      caption: '−3.1 kg since the goal began',
    });
    expect(clientsCardView(row(null, { weightChangeKg: 1.25 }), TODAY, EIGHT).figure?.caption).toBe(
      '+1.3 kg since the goal began',
    );
    expect(clientsCardView(row(null, { weightChangeKg: 0.04 }), TODAY, EIGHT).figure?.caption).toBe(
      'no change since the goal began',
    );
  });

  it('the caption follows the series: one point, no active goal, still loading', () => {
    expect(clientsCardView(row(null), TODAY, [80]).figure?.caption).toBe('first weigh-in');
    expect(clientsCardView(row(null, { weightChangeKg: null }), TODAY, EIGHT).figure?.caption).toBe(
      'latest weigh-in',
    );
    expect(clientsCardView(row(null), TODAY, undefined).figure?.caption).toBeNull();
  });

  it('no weight, or no weigh-ins: no figure row', () => {
    expect(clientsCardView(row(null, { weightKg: null }), TODAY, []).figure).toBeNull();
    expect(clientsCardView(row(null), TODAY, []).figure).toBeNull();
  });
});

describe('clientsCardView: chart caption and details well (design 5.6, 5.7)', () => {
  it('only an overdue card says the latest weight beside the chart caption', () => {
    expect(clientsCardView(row('CHECKIN_OVERDUE'), TODAY, EIGHT).chartLatest).toBe('80.0 kg');
    expect(clientsCardView(row('RED_FLAG'), TODAY, EIGHT).chartLatest).toBeNull();
    expect(clientsCardView(row('CHECKIN_OVERDUE'), TODAY, [80]).chartLatest).toBeNull();
  });

  it('on track with everything: goal, last check-in, adherence, next check-in, plan', () => {
    expect(clientsCardView(row(null), TODAY, EIGHT).details).toEqual([
      { label: 'Goal', value: 'Lose weight' },
      { label: 'Last check-in', value: 'Sun 6 Dec' },
      { label: 'Adherence', value: 'Mostly off plan' },
      { label: 'Next check-in', value: 'Sun 13 Dec' },
      { label: 'Plan', value: 'Version 2', chip: { label: 'Published', dot: 'filled' } },
    ]);
  });

  it('nothing known: "Not set", "None yet", and no adherence or next check-in row', () => {
    const bare = row('NEW_CLIENT', {
      goalPreset: null,
      lastCheckInOn: null,
      lastAdherence: null,
      plan: null,
    });
    expect(clientsCardView(bare, TODAY, []).details).toEqual([
      { label: 'Goal', value: 'Not set' },
      { label: 'Last check-in', value: 'None yet' },
      { label: 'Plan', value: 'None yet' },
    ]);
  });

  it('no next check-in row for overdue, due and new; a hollow dot for a draft or a plan to review', () => {
    for (const code of ['CHECKIN_OVERDUE', 'CHECKIN_DUE', 'NEW_CLIENT']) {
      const labels = clientsCardView(row(code), TODAY, EIGHT).details.map((d) => d.label);
      expect(labels).not.toContain('Next check-in');
    }
    const plan = (status: 'DRAFT' | 'NEEDS_REVIEW') =>
      clientsCardView(row(null, { plan: { status, version: 3 } }), TODAY, EIGHT).details.at(-1);
    expect(plan('DRAFT')).toEqual({
      label: 'Plan',
      value: 'Version 3',
      chip: { label: 'Draft', dot: 'hollow' },
    });
    expect(plan('NEEDS_REVIEW')?.chip).toEqual({ label: 'Needs review', dot: 'hollow' });
  });

  it('overdue with a weight and no chart drawn: a Weight row, with the change when there is one', () => {
    const weight = (weights: number[] | undefined, over: Partial<RosterRow> = {}) =>
      clientsCardView(row('CHECKIN_OVERDUE', over), TODAY, weights).details.find(
        (d) => d.label === 'Weight',
      )?.value;
    expect(weight([80])).toBe('80.0 kg, −3.1 since start');
    expect(weight([80], { weightChangeKg: null })).toBe('80.0 kg');
    // The chart's caption says the weight once it is drawn.
    expect(weight(EIGHT)).toBeUndefined();
    expect(clientsCardView(row('RED_FLAG'), TODAY, [80]).details.map((d) => d.label)).not.toContain(
      'Weight',
    );
  });

  it('a status the role may not read: no strip and no sentence', () => {
    const view = clientsCardView(row(null, { status: null }), TODAY, EIGHT);
    expect(view.strip).toBeNull();
    expect(view.sentence).toBeNull();
  });
});

describe("the card's failed weigh-ins (5.6, fix round 1)", () => {
  it('reads "Couldn\'t load weigh-ins."', () => {
    expect(CLIENTS_CARD_WEIGH_INS_FAILED).toBe("Couldn't load weigh-ins.");
  });
});
