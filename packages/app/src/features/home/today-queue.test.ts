import { describe, expect, it } from 'vitest';
import type { IntakeDraftSummary, Today, TodayItem, TodayReason } from '@gymos/contracts';
import { showsScopeSwitch } from './scope-choice';
import {
  actionHref,
  activityWho,
  coachName,
  filterCounts,
  filterEntries,
  FILTERS,
  GROUP_ORDER,
  groupCount,
  handOff,
  isNetworkFailure,
  leadDoneMessage,
  NEXT_MAX,
  queueEntries,
  queueKey,
  queueRows,
  rowEmphasis,
  todayView,
  topLineParts,
  type TodayCoach,
} from './today-queue';

// Synthetic names only: the repo is public.
const item = (n: number, reason: TodayReason, coach?: TodayCoach | null): TodayItem => {
  const row = {
    clientId: `c${n}`,
    clientName: `Demo client ${n}`,
    lastWeight: { kg: 70 + n / 10, at: '2026-11-16T09:00:00+05:00' },
    weights: [],
    notes: [],
    livePlan: null,
    reason,
    ...(coach === undefined ? {} : { coach }),
  };
  return row;
};
const overdue = (n: number, days: number, coach?: TodayCoach | null) =>
  item(
    n,
    { kind: 'CHECKIN_OVERDUE', checkInId: `k${n}`, scheduledFor: '2026-11-20', daysOverdue: days },
    coach,
  );
const due = (n: number) =>
  item(n, { kind: 'CHECKIN_DUE', checkInId: `k${n}`, scheduledFor: '2026-12-03' });
const flag = (n: number, since: string) => item(n, { kind: 'RED_FLAG', since });
const blocked = (n: number) =>
  item(n, { kind: 'PLAN_NEEDS_REVIEW', planId: `p${n}`, planVersion: 2 });
const draft = (n: number) =>
  item(n, {
    kind: 'DRAFT_AWAITING_PUBLISH',
    planId: `p${n}`,
    planVersion: 1,
    madeAt: '2026-11-16T09:00:00.000Z',
  });
const intake = (n: number, updatedAt: string, step = 3): IntakeDraftSummary => ({
  id: `d${n}`,
  clientName: `Demo client ${n}`,
  step,
  updatedAt,
  expiresAt: '2027-01-01T00:00:00Z',
});

const today = (groups: Partial<Today['groups']>, scope: Today['scope'] = 'mine'): Today => {
  const g = {
    redFlags: [],
    plansBlocked: [],
    overdue: [],
    dueToday: [],
    drafts: [],
    intakeDrafts: [],
    ...groups,
  };
  return {
    scope,
    groups: g,
    counts: {
      redFlags: g.redFlags.length,
      plansBlocked: g.plansBlocked.length,
      overdue: g.overdue.length,
      dueToday: g.dueToday.length,
      drafts: g.drafts.length,
      intakeDrafts: g.intakeDrafts.length,
    },
    nextDueOn: '2026-12-10',
  };
};

// Overdue-heavy, as the mock: the server's overdue order is days, most first.
const populated = today({
  redFlags: [flag(14, '2026-11-20T10:00:00+05:00'), flag(15, '2026-11-16T10:00:00+05:00')],
  plansBlocked: [blocked(7)],
  overdue: [109, 19, 12, 9, 4, 3, 2].map((days, i) => overdue(20 + i, days)),
  dueToday: [due(8), due(33)],
  drafts: [draft(9)],
  intakeDrafts: [intake(64, '2026-11-25T10:00:00Z'), intake(63, '2026-11-20T10:00:00Z')],
});
/** The item at `i`, failing the test when it is missing. */
const at = <T>(xs: readonly T[], i: number): T => {
  const x = xs[i];
  if (x === undefined) throw new Error(`no item at ${i}`);
  return x;
};
const onlyOverdue = today({ overdue: [overdue(1, 1)] });
const FIXTURES: Record<string, Today> = {
  populated,
  empty: today({}),
  onlyIntake: today({ intakeDrafts: [intake(1, '2026-11-20T10:00:00Z', 1)] }),
  onlyFlags: today({ redFlags: [flag(1, '2026-11-20T10:00:00+05:00')] }),
  onlyOverdue: today({ overdue: [overdue(1, 1)] }),
};

const entriesOf = (t: Today) => queueEntries(t, 'kg');

describe('Today queue (S02)', () => {
  it.each(Object.entries(FIXTURES))('%s: top line and chip counts equal the list', (_, t) => {
    const entries = entriesOf(t);
    const counts = filterCounts(entries);
    for (const f of FILTERS) expect(counts[f.key]).toBe(filterEntries(entries, f.key).length);
    // Every row is under exactly one chip.
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(entries.length);
    const [o, d, r] = topLineParts(entries);
    expect(o?.count).toBe(entries.filter((e) => e.group === 'overdue').length);
    // The top line names draft plans only; the Drafts chip counts intake drafts too.
    expect(d?.count).toBe(entries.filter((e) => e.group === 'drafts').length);
    expect(r?.count).toBe(entries.filter((e) => e.group === 'redFlags').length);
  });

  it('words the top line in three fixed parts, plural-aware, zeros kept', () => {
    expect(topLineParts(entriesOf(populated)).map((p) => `${p.count} ${p.words}`)).toEqual([
      '7 check‑ins overdue',
      '1 draft plan waiting to publish',
      '2 red flags',
    ]);
    expect(topLineParts([]).map((p) => `${p.count} ${p.words}`)).toEqual([
      '0 check‑ins overdue',
      '0 draft plans waiting to publish',
      '0 red flags',
    ]);
  });

  it('B1: an overdue check-in is on Today and in its counts', () => {
    const entries = entriesOf(onlyOverdue);
    expect(entries.map((e) => e.group)).toEqual(['overdue']);
    expect(filterCounts(entries).overdue).toBe(1);
    expect(topLineParts(entries)[0]?.count).toBe(1);
  });

  it('runs the groups in urgency order, oldest first inside each', () => {
    const entries = entriesOf(populated);
    const groups = entries.map((e) => e.group);
    expect([...new Set(groups)]).toEqual(GROUP_ORDER);
    expect(groups).toEqual(
      [...groups].sort((a, b) => GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b)),
    );
    // Red flags: the earliest flag first. Overdue: most days first. Intake: the oldest save first.
    expect(entries.filter((e) => e.group === 'redFlags').map((e) => e.name)).toEqual([
      'Demo client 15',
      'Demo client 14',
    ]);
    expect(entries.filter((e) => e.group === 'overdue').map((e) => e.status.label)[0]).toBe(
      'Check‑in 109 d overdue',
    );
    // Shuffled server order still comes out oldest first.
    const shuffled = entriesOf(today({ overdue: [overdue(1, 3), overdue(2, 40), overdue(3, 9)] }));
    expect(shuffled.map((e) => e.id)).toEqual(['c2', 'c3', 'c1']);
    expect(entries.filter((e) => e.group === 'intakeDrafts').map((e) => e.id)).toEqual([
      'd63',
      'd64',
    ]);
  });

  it('leads with the first item in group order, and the next leads once it is done', () => {
    const entries = entriesOf(populated);
    const leads = (list: typeof entries) => queueRows(list, [], null, null).map((r) => r.lead);
    expect(leads(entries)).toEqual(entries.map((_, i) => i === 0));
    expect(entries[0]?.name).toBe('Demo client 15');
    const after = entries.slice(1);
    expect(leads(after)).toEqual(after.map((_, i) => i === 0));
    expect(after[0]?.name).toBe('Demo client 14');
    expect(leadDoneMessage('Demo client 15', after[0]?.name)).toBe(
      'Demo client 15 done. Next: Demo client 14.',
    );
    expect(leadDoneMessage('Demo client 1', undefined)).toBe('Demo client 1 done.');
    // Red-flag and blocked-plan rows show their reason; the rest are quiet.
    const rows = entries.map((e, i) => rowEmphasis(e, i === 0));
    expect(rows[1]).toBe('safety');
    expect(rows[2]).toBe('safety');
    expect(rows[3]).toBe('quiet');
  });

  it('gives each status its own chip icon and words (#238)', () => {
    const byGroup = Object.fromEntries(entriesOf(populated).map((e) => [e.group, e.status]));
    expect(byGroup.redFlags).toEqual({ tone: 'danger', label: 'Red flag', icon: 'Flag' });
    expect(byGroup.plansBlocked).toEqual({
      tone: 'warningSolid',
      label: 'Plan blocked',
      icon: 'AlertTriangle',
    });
    expect(byGroup.overdue).toEqual({
      tone: 'warning',
      label: 'Check‑in 2 d overdue',
      icon: 'Clock',
    });
    expect(byGroup.dueToday).toEqual({ tone: 'calm', label: 'Check‑in due', icon: 'Calendar' });
    expect(byGroup.drafts).toEqual({ tone: 'draft', label: 'Draft v1', icon: 'Pencil' });
    expect(byGroup.intakeDrafts).toEqual({
      tone: 'draft',
      label: 'Intake, step 3 of 5',
      icon: 'Pencil',
    });
  });

  it('routes row actions, with the remaining overdue and due ids as `next`', () => {
    const entries = entriesOf(populated);
    const by = (id: string) =>
      at(
        entries,
        entries.findIndex((e) => e.id === id),
      );
    expect(by('c15').href).toBe('/clients/c15');
    expect(actionHref(by('c15'), entries)).toBe('/clients/c15/progress');
    expect(actionHref(by('c7'), entries)).toBe('/clients/c7/plan');
    expect(actionHref(by('c9'), entries)).toBe('/clients/c9/plan');
    expect(actionHref(by('d63'), entries)).toBe('/clients/new?draft=d63');
    expect(by('d63').href).toBe('/clients/new?draft=d63');
    expect(actionHref(by('c20'), entries)).toBe(
      '/clients/c20/check-in?from=today&next=c21,c22,c23,c24,c25,c26,c8,c33',
    );
    // O162: the origin goes even with no `next`; rows that open another page don't get it.
    expect(actionHref(by('c33'), entries)).toBe('/clients/c33/check-in?from=today');
    const many = entriesOf(
      today({ overdue: Array.from({ length: 60 }, (_, i) => overdue(i, 60 - i)) }),
    );
    const next = new URL(actionHref(at(many, 0), many), 'https://x').searchParams.get('next') ?? '';
    expect(next.split(',')).toHaveLength(NEXT_MAX);
    expect(next.split(',')[0]).toBe('c1');
  });

  it('never shows all clear while items exist', () => {
    for (const t of Object.values(FIXTURES)) {
      const entries = entriesOf(t).length;
      for (const clientCount of [undefined, 0, 1, 40]) {
        for (const failed of [false, true]) {
          const view = todayView({
            today: t,
            failed,
            networkFailure: failed,
            entries,
            clientCount,
          });
          if (entries > 0) expect(view.kind).not.toBe('allClear');
        }
      }
    }
    expect(
      todayView({
        today: FIXTURES.empty,
        failed: false,
        networkFailure: false,
        entries: 0,
        clientCount: 3,
      }),
    ).toEqual({ kind: 'allClear', nextDueOn: '2026-12-10' });
  });

  it('draws first run, loading, error and offline', () => {
    const base = { failed: false, networkFailure: false };
    expect(todayView({ ...base, today: undefined, entries: 0, clientCount: undefined }).kind).toBe(
      'loading',
    );
    expect(todayView({ ...base, today: FIXTURES.empty, entries: 0, clientCount: 0 }).kind).toBe(
      'firstRun',
    );
    expect(
      todayView({ ...base, today: FIXTURES.empty, entries: 0, clientCount: undefined }).kind,
    ).toBe('loading');
    // No queue yet and the load failed: the error state with Retry.
    expect(
      todayView({
        failed: true,
        networkFailure: true,
        today: undefined,
        entries: 0,
        clientCount: undefined,
      }).kind,
    ).toBe('error');
    // A server error with a queue loaded doesn't claim to be offline.
    expect(
      todayView({
        failed: true,
        networkFailure: false,
        today: populated,
        entries: 16,
        clientCount: undefined,
      }).kind,
    ).toBe('error');
    // Offline: the last-loaded queue stays, under the banner.
    expect(
      todayView({
        failed: true,
        networkFailure: true,
        today: populated,
        entries: 16,
        clientCount: undefined,
      }),
    ).toEqual({ kind: 'queue', offline: true });
    // Offline with an empty queue and no client count: the error state, never a spinner.
    expect(
      todayView({
        failed: true,
        networkFailure: true,
        today: FIXTURES.empty,
        entries: 0,
        clientCount: undefined,
      }).kind,
    ).toBe('error');
    expect(isNetworkFailure(new TypeError('Failed to fetch'))).toBe(true);
    expect(isNetworkFailure(new Error('fetch failed: offline'))).toBe(true);
    expect(isNetworkFailure(new DOMException('timed out', 'TimeoutError'))).toBe(true);
    expect(isNetworkFailure(new Error('Internal Server Error'))).toBe(false);
  });

  it('while offline, a tap on a row still opens the hub', () => {
    // The row's target doesn't depend on the connection; the hub shows its own error (S04).
    for (const e of entriesOf(populated).filter((x) => x.group !== 'intakeDrafts')) {
      expect(e.href).toBe(`/clients/${e.id}`);
    }
  });

  it('acts on J, K, arrows and C inside the queue and on nothing outside it', () => {
    const entries = entriesOf(populated);
    const overdueAt = entries.findIndex((e) => e.group === 'overdue');
    expect(queueKey({ key: 'j' }, 0, entries)).toEqual({ focus: 1 });
    expect(queueKey({ key: 'ArrowDown' }, 0, entries)).toEqual({ focus: 1 });
    expect(queueKey({ key: 'K' }, 3, entries)).toEqual({ focus: 2 });
    expect(queueKey({ key: 'ArrowUp' }, 0, entries)).toEqual({ focus: 0 });
    expect(queueKey({ key: 'j' }, entries.length - 1, entries)).toEqual({
      focus: entries.length - 1,
    });
    expect(queueKey({ key: 'c' }, overdueAt, entries)).toEqual({
      navigate: actionHref(at(entries, overdueAt), entries),
    });
    // O162: the C key carries Today's origin, with `next` as before.
    expect(queueKey({ key: 'c' }, overdueAt, entries)).toEqual({
      navigate: '/clients/c20/check-in?from=today&next=c21,c22,c23,c24,c25,c26,c8,c33',
    });
    // C does nothing on a row whose action isn't Start check-in.
    expect(queueKey({ key: 'c' }, 0, entries)).toBeNull();
    // Outside the queue (focus not on a row), and with a modifier (⌘K is F6's), nothing happens.
    for (const key of ['j', 'k', 'c', 'ArrowDown'])
      expect(queueKey({ key }, null, entries)).toBeNull();
    expect(queueKey({ key: 'k', metaKey: true }, 2, entries)).toBeNull();
    // Enter is the row link's own key.
    expect(queueKey({ key: 'Enter' }, 2, entries)).toBeNull();
  });

  it('names the coach on "All coaches", "you" for the viewer\'s own clients', () => {
    const t = today(
      {
        overdue: [
          overdue(1, 5, { name: 'Demo coach 3', isViewer: false }),
          overdue(2, 4, { name: 'Demo coach 1', isViewer: true }),
          overdue(3, 3, null),
        ],
      },
      'all',
    );
    const entries = entriesOf(t);
    expect(entries.map((e) => coachName(e, 'all'))).toEqual(['Demo coach 3', 'you', undefined]);
    expect(entries.map((e) => coachName(e, 'mine'))).toEqual([undefined, undefined, undefined]);
  });
});

describe('fix round 1: the hand-off, the roving list, offline and the fuller reason', () => {
  const snap = (entries: ReturnType<typeof entriesOf>, scopeKey = 'default', loaded = true) => ({
    scopeKey,
    loaded,
    entries,
  });
  const entries = entriesOf(populated);

  // Review blocker 1: 6a45c90 compared the lists whatever the scope, so a switch "finished" the lead.
  it('a scope switch or a first load is not a task done', () => {
    const others = entries.slice(3);
    expect(handOff(snap(entries, 'mine'), snap(others, 'all'), null).message).toBeNull();
    expect(handOff(snap(entries, 'mine'), snap(others, 'all'), null).leaving).toEqual([]);
    // The other scope still loading, then loaded.
    expect(handOff(snap(entries, 'mine'), snap([], 'all', false), null).message).toBeNull();
    expect(handOff(snap([], 'all', false), snap(others, 'all'), null).leaving).toEqual([]);
  });

  it('the lead done: the next row leads and is named; another row done says nothing', () => {
    const step = handOff(snap(entries), snap(entries.slice(1)), null);
    expect(step.message).toBe('Demo client 15 done. Next: Demo client 14.');
    expect(step.nextLead).toBe(at(entries, 1).key);
    expect(step.leaving.map((l) => [l.entry.name, l.wasLead])).toEqual([['Demo client 15', true]]);
    const quiet = handOff(snap(entries), snap(entries.filter((_, i) => i !== 5)), null);
    expect(quiet.message).toBeNull();
    expect(quiet.nextLead).toBeNull();
    expect(quiet.leaving).toHaveLength(1);
    // The same list again: one shared "nothing", so setting it twice doesn't re-render.
    expect(handOff(snap(entries), snap(entries), null)).toBe(
      handOff(snap(entries), snap(entries), null),
    );
  });

  // Review non-blocking 4: a leaving row used to land at the top of its group.
  it('a leaving row keeps its own place, and the new lead waits for the gap to close', () => {
    const without = entries.filter((_, i) => i !== 5);
    const step = handOff(snap(entries), snap(without), null);
    const rows = queueRows(without, step.leaving, null, null);
    expect(rows.map((r) => r.entry.key)).toEqual(entries.map((e) => e.key));
    expect(rows[5]).toMatchObject({ leaving: true, lead: false, tabStop: false });

    const done = handOff(snap(entries), snap(entries.slice(1)), null);
    const held = queueRows(entries.slice(1), done.leaving, done.nextLead, null);
    // The state is committed (the old lead is leaving, the list is the new one); only the grow waits.
    expect(held.map((r) => [r.leaving, r.lead]).slice(0, 2)).toEqual([
      [true, true],
      [false, false],
    ]);
    const grown = queueRows(entries.slice(1), [], null, null);
    expect(grown[0]?.lead).toBe(true);
  });

  // Review blocker 3: every row's name was a Tab stop.
  it('the roving list has one Tab stop: the row last focused, else the first', () => {
    const stops = (active: string | null) =>
      queueRows(entries, [], null, active)
        .filter((r) => r.tabStop)
        .map((r) => r.entry.key);
    expect(stops(null)).toEqual([at(entries, 0).key]);
    expect(stops(at(entries, 4).key)).toEqual([at(entries, 4).key]);
    // The focused row has gone: back to the first.
    expect(stops('overdue:gone')).toEqual([at(entries, 0).key]);
  });

  // Review blocker 2: TanStack pauses a fetch offline on web, so nothing is `failed`.
  it('a paused fetch is offline: the banner over a loaded queue, the error state with nothing loaded', () => {
    const paused = { failed: false, networkFailure: false, paused: true };
    expect(todayView({ ...paused, today: populated, entries: 16, clientCount: undefined })).toEqual(
      { kind: 'queue', offline: true },
    );
    expect(
      todayView({ ...paused, today: undefined, entries: 0, clientCount: undefined }).kind,
    ).toBe('error');
    expect(
      todayView({ ...paused, today: FIXTURES.empty, entries: 0, clientCount: undefined }).kind,
    ).toBe('error');
  });

  it('words the fuller reason (F7.10), and hides it where the API sends null (O154)', () => {
    const flagged = (detail: NonNullable<TodayItem['detail']> | null): TodayItem => ({
      ...flag(1, '2026-11-20T10:00:00+05:00'),
      detail,
    });
    const reasonOf = (t: Today) => entriesOf(t)[0]?.reason;
    expect(
      reasonOf(
        today({
          redFlags: [
            flagged({
              kind: 'RED_FLAG',
              checkInId: 'k1',
              scheduledFor: '2026-11-16',
              flags: ['BP_CRISIS'],
              reading: null,
              moreFlags: 0,
            }),
          ],
        }),
      ),
    ).toMatch(/^Very high blood pressure at the .* check‑in$/);
    // A viewer who may not read it: nothing of the flag, only what the chip already says.
    const hidden = reasonOf(today({ redFlags: [flagged(null)] }));
    expect(hidden).toMatch(/^Red flag since /);
    expect(hidden).not.toMatch(/blood pressure/);
    expect(
      reasonOf(
        today({
          plansBlocked: [
            {
              ...blocked(7),
              detail: {
                kind: 'PLAN_NEEDS_REVIEW',
                conflicts: [
                  { foodName: 'Demo food 1', allergen: 'peanut' },
                  { foodName: 'Demo food 2', allergen: 'peanut' },
                ],
                ruleConflicts: [],
              },
            },
          ],
        }),
      ),
    ).toBe('Plan v2 has Demo food 1 and 1 more · peanut');
    expect(
      reasonOf(
        today({
          plansBlocked: [
            {
              ...blocked(7),
              detail: {
                kind: 'PLAN_NEEDS_REVIEW',
                conflicts: [],
                ruleConflicts: [{ foodName: 'Demo food 1', rule: 'no_beef' }],
              },
            },
          ],
        }),
      ),
    ).toBe('Plan v2 has Demo food 1 · No Beef');
  });
});

// Fix round 2. At e98a9a0 the rail wrote "You · Demo client 11" on both scopes (review 2, blocker 2), and
// a group's heading read "· 0" while its last row left (non-blocking 3).
describe('fix round 2', () => {
  it('a rail activity names its coach only on "All coaches", after the client', () => {
    const mine = { clientName: 'Demo client 11', coach: { name: 'Demo coach 1', isViewer: true } };
    const other = {
      clientName: 'Demo client 12',
      coach: { name: 'Demo coach 3', isViewer: false },
    };
    expect(activityWho(mine, 'mine')).toBe('Demo client 11');
    expect(activityWho(mine, 'all')).toBe('Demo client 11 · You');
    expect(activityWho(other, 'all')).toBe('Demo client 12 · Demo coach 3');
    expect(activityWho({ clientName: 'Demo client 13', coach: null }, 'all')).toBe(
      'Demo client 13',
    );
  });

  it('a group keeps its old count while its last row leaves', () => {
    expect(groupCount([{ leaving: true }, { leaving: false }, { leaving: false }])).toBe(2);
    expect(groupCount([{ leaving: true }])).toBe(1);
    expect(groupCount([{ leaving: true }, { leaving: true }])).toBe(2);
  });
});

describe('the scope switch (O35, O152)', () => {
  it('shows for org and outlet roles with a coach profile, never for a coach', () => {
    expect(showsScopeSwitch(['ORG_ADMIN'], 'mine')).toBe(true);
    expect(showsScopeSwitch(['COACH', 'OUTLET_ADMIN'], 'mine')).toBe(true);
    expect(showsScopeSwitch(['COACH'], 'mine')).toBe(false);
    // An admin without a coach profile: "All coaches" and no switch.
    expect(showsScopeSwitch(['ORG_ADMIN'], 'all')).toBe(false);
    expect(showsScopeSwitch(['UNKNOWN_ROLE'], 'mine')).toBe(false);
  });
});
