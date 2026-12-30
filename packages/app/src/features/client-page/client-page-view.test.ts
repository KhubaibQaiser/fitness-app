import { describe, expect, it } from 'vitest';
import {
  ApiError,
  type ClientDetail,
  type ProgressCheckIn,
  type ProgressEvent,
  type ProgressSeries,
  type VerdictReason,
} from '@gymos/contracts';
import { formatWeightChange } from '../../lib/format/units';
import { flagSentence, parseTodayDeck } from '../today-deck/today-deck-data';
import { progressMetric } from './client-page-progress';
import { progressVitals } from './client-page-progress-fixture';
import {
  changeText,
  clientPageMenu,
  clientPagePanelHrefs,
  clientPageView,
  escapeGoesBack,
  pdfFailure,
  sentenceText,
} from './client-page-view';

const TODAY = '2026-12-10';
const KG = { weight: 'kg', height: 'cm', length: 'cm' } as const;
const LB = { weight: 'lb', height: 'ft_in', length: 'in' } as const;

const must = <T>(x: T | null | undefined): T => {
  if (x === null || x === undefined) throw new Error('expected a value');
  return x;
};

const goal = (
  over: Partial<NonNullable<ClientDetail['goal']>> = {},
): NonNullable<ClientDetail['goal']> => ({
  id: 'g1',
  preset: 'LOSE' as const,
  rate: 'STANDARD' as const,
  startDate: '2026-10-01',
  startWeightKg: 88,
  targetWeightKg: 78,
  targetDate: null,
  expectedWeeklyDeltaKg: -0.5,
  targetKcal: null,
  initialTargets: null,
  tdeeEstimate: null,
  checkinWeekday: 1,
  status: 'ACTIVE',
  ...over,
});

const detail = (over: Partial<ClientDetail> = {}, client: object = {}): ClientDetail => ({
  client: {
    id: 'c1',
    name: 'Demo client 4',
    sex: 'F',
    dob: '1990-01-01',
    phone: '+923001234567',
    email: null,
    heightCm: 165,
    activityLevel: 1.55,
    medicalFlags: null,
    intake: { signedAt: '2026-10-01', signaturePngBase64: 'iVBOR' },
    status: 'active',
    createdAt: '2026-10-01',
    ...client,
  },
  goal: goal(),
  latestWeightKg: 83.1,
  goalProgressPct: 49,
  status: { code: null, needsAttention: false, daysOverdue: null },
  dietaryProfile: null,
  plans: [
    {
      id: 'p1',
      version: 3,
      title: null,
      status: 'PUBLISHED',
      targets: { kcal: 2100, proteinG: 150, carbsG: 210, fatG: 70, fiberG: 30 },
      publishedAt: '2026-11-10T09:00:00Z',
    },
  ],
  recentCheckIns: [],
  ...over,
});

const checkIn = (date: string, over: Partial<ProgressCheckIn> = {}): ProgressCheckIn => ({
  kind: 'CHECK_IN',
  id: `ci${date}`,
  goalId: 'g1',
  date,
  status: 'COMPLETED',
  completedAt: `${date}T10:00:00Z`,
  weightKg: null,
  changeKg: null,
  adherenceRating: 4,
  verdict: 'HOLD',
  verdictReasons: null,
  coachNotes: null,
  ...over,
});

type CheckInFlag = Extract<VerdictReason, { code: 'RED_FLAG' }>['flag'];

const series = (events: ProgressEvent[]): ProgressSeries => ({ today: TODAY, goal: null, events });

const WEIGHED = [
  progressVitals('2026-11-12', 84.6),
  progressVitals('2026-11-26', 83.9),
  progressVitals('2026-12-08', 83.1),
];

describe('clientPageView: the next steps in their fixed order (design 5.4)', () => {
  it('an overdue check-in, then the draft plan: two steps, the strip says the first', () => {
    const d = detail({
      plans: [{ ...must(detail().plans[0]), status: 'DRAFT', version: 4, publishedAt: null }],
    });
    const v = clientPageView(
      d,
      series([...WEIGHED, checkIn('2026-12-01', { status: 'DUE', completedAt: null })]),
      KG,
    );
    expect(v.steps.map((s) => s.id)).toEqual(['checkin', 'draft']);
    expect(v.state).toMatchObject({
      label: 'Check-in overdue',
      short: 'Overdue 9 d',
      color: 'over',
    });
    expect(sentenceText(must(v.steps[0]).sentence)).toBe(
      'The check-in was due Tue 1 Dec. That is 9 days ago.',
    );
    expect(must(v.steps[0]).sentence.find((p) => p.bold)?.text).toBe('9 days');
    expect(v.steps[1]).toMatchObject({ action: 'Review draft', short: 'Draft v4' });
    expect(must(v.steps[0]).href).toBe('/clients/c1/check-in');
  });

  it('a red flag comes first and names the drop; nothing clears it (O207 item 4)', () => {
    const v = clientPageView(
      detail({}, { dob: null }),
      series([
        ...WEIGHED,
        checkIn('2026-12-05', { verdict: 'REFER_REVIEW', weightKg: 81.4, changeKg: -2.5 }),
        checkIn('2026-12-09', { verdict: 'HOLD' }),
      ]),
      KG,
    );
    expect(v.steps.map((s) => s.id)).toEqual(['flag', 'dob']);
    expect(sentenceText(must(v.steps[0]).sentence)).toBe(
      'Rapid weight loss at the Sat 5 Dec check-in: 2.5 kg in 7 days. Nobody has reviewed it yet.',
    );
    expect(must(v.steps[0]).href).toBe('/clients/c1/check-ins/ci2026-12-05');
  });

  it.each([
    ['2026-12-10', 'RAPID_LOSS', "Rapid weight loss at today's check-in: 2.5 kg in 7 days."],
    ['2026-12-09', 'RAPID_LOSS', "Rapid weight loss at yesterday's check-in: 2.5 kg in 7 days."],
    ['2026-12-11', 'RAPID_LOSS', "Rapid weight loss at tomorrow's check-in: 2.5 kg in 7 days."],
    ['2026-12-05', 'BP_CRISIS', 'Very high blood pressure at the Sat 5 Dec check-in.'],
    ['2026-12-10', 'BP_CRISIS', "Very high blood pressure at today's check-in."],
    [
      '2026-12-10',
      'BP_ELEVATED_WITH_MEDICAL',
      "Raised blood pressure with a medical condition on file, at today's check-in.",
    ],
    ['2026-12-10', 'RHR_SPIKE', "Resting heart rate jumped at today's check-in."],
  ] satisfies [string, CheckInFlag, string][])(
    'words the day of a red flag on %s, %s (#851)',
    (date, flag, words) => {
      const flagged = checkIn(date, {
        verdict: 'REFER_REVIEW',
        changeKg: -2.5,
        verdictReasons: [{ code: 'RED_FLAG', flag }],
      });
      const v = clientPageView(detail(), series([...WEIGHED, flagged]), KG);
      expect(sentenceText(must(v.steps[0]).sentence)).toBe(`${words} Nobody has reviewed it yet.`);
    },
  );

  it('uses the generic red flag wording when an older check-in has no reason data', () => {
    const flagged = checkIn(TODAY, { verdict: 'REFER_REVIEW' });
    const view = clientPageView(detail(), series([...WEIGHED, flagged]), KG);
    expect(sentenceText(must(view.steps[0]).sentence)).toBe(
      "Red flag at today's check-in. Nobody has reviewed it yet.",
    );
  });

  it('uses the generic wording for an unrecognized flag code', () => {
    expect(flagSentence('UNKNOWN', 'today')).toBe("Red flag at today's check-in");
  });

  it('a brand-new client: not signed, then no goal; due today reads "Due today"', () => {
    const v = clientPageView(
      detail({ goal: null, plans: [], latestWeightKg: null }, { intake: null, dob: null }),
      series([checkIn(TODAY, { status: 'DUE', completedAt: null })]),
      KG,
    );
    expect(v.steps.map((s) => s.id)).toEqual(['checkin', 'sign', 'goal']);
    expect(v.state).toMatchObject({ label: 'Check-in due', short: 'Due today', color: 'draft' });
  });

  it('a needs-review plan is "Plan blocked" in the overdue family', () => {
    const v = clientPageView(
      detail({ plans: [{ ...must(detail().plans[0]), status: 'NEEDS_REVIEW', version: 2 }] }),
      series(WEIGHED),
      KG,
    );
    expect(v.steps[0]).toMatchObject({ id: 'review', short: 'Plan blocked', family: 'overdue' });
  });

  it('nothing waiting: no steps, "On track", the calm line has the next check-in', () => {
    const v = clientPageView(
      detail(),
      series([...WEIGHED, checkIn('2026-12-15', { status: 'DUE', completedAt: null })]),
      KG,
    );
    expect(v.steps).toEqual([]);
    expect(v.state).toMatchObject({ label: 'On track', family: 'clear', color: 'ink2' });
    expect(v.calmNext).toBe('Next check-in Tue 15 Dec');
    expect(v.offTrack).toBe(false);
  });

  describe('a client the list calls off track', () => {
    const status = { code: 'OFF_TRACK', needsAttention: true, daysOverdue: null };

    it('says "Off track" when nothing waits, and keeps the next check-in', () => {
      const v = clientPageView(
        detail({ status }),
        series([...WEIGHED, checkIn('2026-12-15', { status: 'DUE', completedAt: null })]),
        KG,
      );
      expect(v.steps).toEqual([]);
      expect(v.state).toEqual({
        icon: 'se',
        label: 'Off track',
        short: 'Off track',
        family: 'overdue',
        color: 'over',
      });
      expect(v.offTrack).toBe(true);
      expect(v.calmNext).toBe('Next check-in Tue 15 Dec');
    });

    it('keeps a waiting step first', () => {
      const v = clientPageView(
        detail({
          status,
          plans: [{ ...must(detail().plans[0]), status: 'NEEDS_REVIEW', version: 2 }],
        }),
        series(WEIGHED),
        KG,
      );
      expect(v.state).toMatchObject({ short: 'Plan blocked' });
    });
  });

  it('an archived client has no status on the list and reads "On track"', () => {
    const v = clientPageView(detail({ status: null }), series(WEIGHED), KG);
    expect(v.state.label).toBe('On track');
  });
});

describe('clientPageView: the figure (design 5.5)', () => {
  it('a trend with a goal: change since the goal began, and the pace sentence', () => {
    const v = clientPageView(detail(), series(WEIGHED), KG);
    expect(v.metric).toEqual({ num: '83.1', unit: 'kg', caption: '−4.9 kg since the goal began' });
    expect(v.weighIns).toHaveLength(3);
    // 10 weeks in at −0.5 a week plans 83.0 kg: 83.1 is within 0.25, so on pace.
    expect(sentenceText(must(v.pace))).toMatch(/^5\.1 kg to go\. On pace for /);
  });

  it.each([
    [81.6, '1.4 kg ahead of the planned pace.'],
    [84.4, '1.4 kg behind the planned pace.'],
  ])('off the planned pace (83.0 kg) at %s kg: "%s" (owner, 2026-12-10)', (kg, words) => {
    const v = clientPageView(
      detail({ latestWeightKg: kg }),
      series([...WEIGHED.slice(0, 2), progressVitals('2026-12-08', kg)]),
      KG,
    );
    expect(sentenceText(must(v.pace)).endsWith(` ${words}`)).toBe(true);
  });

  it('one weigh-in: the first weigh-in caption and the distance to the goal', () => {
    const v = clientPageView(
      detail({
        latestWeightKg: 162.4,
        goal: goal({ startWeightKg: 162.4, targetWeightKg: 98, startDate: '2026-12-03' }),
      }),
      series([progressVitals('2026-12-03', 162.4)]),
      KG,
    );
    expect(v.metric).toEqual({ num: '162.4', unit: 'kg', caption: 'first weigh-in, Thu 3 Dec' });
    expect(sentenceText(must(v.pace))).toBe('64.4 kg to the goal of 98.0 kg.');
  });

  it('a maintain goal holds over the target; no goal has no pace sentence', () => {
    const hold = clientPageView(
      detail({
        latestWeightKg: 70.3,
        goal: goal({
          preset: 'MAINTAIN',
          startWeightKg: 70,
          targetWeightKg: 70,
          expectedWeeklyDeltaKg: 0,
        }),
      }),
      series(WEIGHED),
      KG,
    );
    expect(sentenceText(must(hold.pace))).toBe('Holding 0.3 kg over the 70.0 kg goal.');
    const none = clientPageView(detail({ goal: null }), series(WEIGHED), KG);
    expect(none.pace).toBeNull();
    expect(none.metric?.caption).toBe('latest weigh-in, Tue 8 Dec');
  });

  it('no weigh-in: no metric', () => {
    expect(clientPageView(detail({ latestWeightKg: null }), series([]), KG).metric).toBeNull();
  });
});

describe("clientPageView in pounds (O696): Overview's words in the coach's unit", () => {
  it('the figure, its caption and the pace sentence', () => {
    const v = clientPageView(detail(), series(WEIGHED), LB);
    expect(v.metric).toEqual({
      num: '183.2',
      unit: 'lb',
      caption: '−10.8 lb since the goal began',
    });
    expect(sentenceText(must(v.pace))).toMatch(/^11\.2 lb to go\. On pace for /);
  });

  it('rounds a change once, on pounds: 5.05 kg is 11.1 lb, not 11.2', () => {
    const v = clientPageView(detail({ latestWeightKg: 82.95 }), series(WEIGHED), LB);
    expect(v.metric?.caption).toBe('−11.1 lb since the goal began');
  });

  it('a change under half a tenth of a pound is no change', () => {
    const v = clientPageView(detail({ latestWeightKg: 88.02 }), series(WEIGHED), LB);
    expect(v.metric?.caption).toBe('no change since the goal began');
  });

  it("the red flag's drop", () => {
    const v = clientPageView(
      detail(),
      series([
        ...WEIGHED,
        checkIn('2026-12-05', { verdict: 'REFER_REVIEW', weightKg: 81.4, changeKg: -2.5 }),
      ]),
      LB,
    );
    expect(sentenceText(must(v.steps[0]).sentence)).toContain(': 5.5 lb in 7 days.');
  });
});

describe('one change, one figure', () => {
  const figure = (text: string) => /[\d.]+/.exec(text)?.[0];

  it.each([
    [80.1, 77.15, -2.95, KG, '3.0'],
    [80.1, 77.15, -2.95, LB, '6.5'],
    [88, 85.05, -2.95, KG, '3.0'],
  ])('%s to %s kg on every screen', (start, latest, changeKg, units, shown) => {
    const check = checkIn('2026-12-05', { verdict: 'REFER_REVIEW', weightKg: latest, changeKg });
    const d = detail({ latestWeightKg: latest });
    const s = series([progressVitals('2026-11-12', start), check]);
    const g = { ...goal(), startWeightKg: start };
    const v = clientPageView({ ...d, goal: g }, s, units);
    const item = {
      clientId: 'a',
      clientName: 'Ayesha Khan',
      weights: [],
      notes: [],
      livePlan: null,
      reason: { kind: 'RED_FLAG', since: '2026-12-05' },
      detail: {
        kind: 'RED_FLAG',
        checkInId: 'c9',
        scheduledFor: '2026-12-05',
        flags: ['RAPID_LOSS'],
        reading: { flag: 'RAPID_LOSS', changeKg, days: 7 },
        moreFlags: 0,
      },
    };
    const deck = parseTodayDeck(
      {
        groups: { redFlags: [item], plansBlocked: [], overdue: [], dueToday: [], drafts: [] },
        nextDueOn: null,
        week: null,
      },
      new Date(2026, 11, 10, 9, 0),
      units.weight,
    );
    if (!deck.ok) throw deck.error;
    expect({
      today: figure(must(deck.data.clients[0]?.figure).num),
      redFlag: figure(must(must(v.steps[0]).sentence.find((p) => p.bold)).text),
      overview: figure(must(v.metric).caption),
      progress: figure(must(progressMetric({ ...s, goal: g }, units)).caption),
      record: figure(changeText(changeKg, units)),
      checkIn: figure(formatWeightChange(latest - start, units.weight)),
    }).toEqual({
      today: shown,
      redFlag: shown,
      overview: shown,
      progress: shown,
      record: shown,
      checkIn: shown,
    });
  });
});

describe('clientPageView: the safety line (5.2)', () => {
  it('says severe allergies, then each medical flag', () => {
    const v = clientPageView(
      detail(
        {
          dietaryProfile: {
            id: 'd1',
            version: 1,
            restrictions: [
              { type: 'ALLERGY_SEVERE', code: 'peanut' },
              { type: 'DISLIKE', code: 'okra' },
            ],
          },
        },
        { medicalFlags: { physicianClearanceRequired: true, conditions: ['Asthma'] } },
      ),
      series(WEIGHED),
      KG,
    );
    expect(v.safety).toMatch(/^Severe allergy: .+\. Physician clearance required\. Asthma\.$/);
  });
});

describe('clientPageMenu (5.11)', () => {
  it('eight rows with a phone; the PDF cannot run without a signed intake', () => {
    const rows = clientPageMenu(detail({}, { intake: null }), { pending: false, failed: null });
    expect(rows.map((r) => r.label)).toEqual([
      'Log check-in',
      'Weigh-in and vitals',
      'Edit goal',
      'Edit dietary profile',
      'View plan',
      'Add note',
      'Open WhatsApp',
      'Download intake PDF',
    ]);
    expect(rows.find((r) => r.id === 'whatsapp')?.href).toBe('https://wa.me/923001234567');
    expect(rows.at(-1)).toMatchObject({ disabled: true, small: 'Ready once the intake is signed' });
  });
  it('no phone, no WhatsApp row; no goal reads "Set goal"', () => {
    const rows = clientPageMenu(detail({ goal: null }, { phone: null }), {
      pending: false,
      failed: null,
    });
    expect(rows.map((r) => r.id)).not.toContain('whatsapp');
    expect(rows[2]?.label).toBe('Set goal');
  });
  it('the PDF row is busy while the file is prepared, and can be tried again when it failed', () => {
    const intake = { signedAt: '2026-12-24T09:00:00Z', signaturePngBase64: 'x' };
    const row = (pdf: { pending: boolean; failed: string | null }) =>
      clientPageMenu(detail({}, { intake }), pdf).at(-1);
    expect(row({ pending: true, failed: null })).toEqual({
      id: 'pdf',
      label: 'Preparing intake PDF…',
      icon: 'dl',
      disabled: true,
      busy: true,
    });
    expect(row({ pending: false, failed: 'why' })).toMatchObject({
      label: 'Download intake PDF',
      small: 'why',
    });
  });
});

describe('pdfFailure', () => {
  it('says that a damaged signature is the reason', () => {
    expect(pdfFailure(new ApiError(422, 'SIGNATURE_UNREADABLE', 'any title'))).toBe(
      "Couldn't prepare the PDF. The saved signature can't be read.",
    );
  });
  it.each([
    ['a server error', new ApiError(500, 'INTERNAL', 'any title')],
    ['no answer', new TypeError('Failed to fetch')],
  ])('asks for another try after %s', (_label, error) => {
    expect(pdfFailure(error)).toBe("Couldn't prepare the PDF. Try again.");
  });
});

describe('Escape on the client page', () => {
  const bare = { defaultPrevented: false, field: false, overlay: false };
  it('goes back from the bare page', () => {
    expect(escapeGoesBack(bare)).toBe(true);
  });
  it('does not when another handler already took it (the command palette)', () => {
    expect(escapeGoesBack({ ...bare, defaultPrevented: true })).toBe(false);
  });
  it('does not from a field, or while a sheet or dialog is open', () => {
    expect(escapeGoesBack({ ...bare, field: true })).toBe(false);
    expect(escapeGoesBack({ ...bare, overlay: true })).toBe(false);
  });
});

describe('clientPagePanelHrefs (finding 7, O400)', () => {
  it('is the four routes the page and its menu go to, prefetched: goal, plan (viewport, prefetch only), dietary and vitals', () => {
    expect(clientPagePanelHrefs('c1')).toEqual([
      '/clients/c1/goal/new',
      '/clients/c1/plan',
      '/clients/c1/dietary',
      '/clients/c1/vitals/new',
    ]);
  });
  it('holds every panel route of the menu, so a new menu row cannot skip the prefetch', () => {
    const menu = clientPageMenu(detail(), { pending: false, failed: null })
      .map((r) => r.href)
      .filter((h): h is string => h !== undefined && h.startsWith('/') && !h.endsWith('/check-in'));
    expect([...clientPagePanelHrefs('c1')].sort()).toEqual([...menu].sort());
  });
});
