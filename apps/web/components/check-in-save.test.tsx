// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Activity } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Stay = { kind: string; message: unknown; button: { label: string } };
const toasts = vi.hoisted(() => new Map<string, unknown>());
vi.mock('@gymos/ui', async (actual) => ({
  ...(await actual<object>()),
  stayToast: (toast: { id: string }) => toasts.set(toast.id, toast),
  dismissToast: (id: string) => toasts.delete(id),
}));
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/check-in/use-check-in-done', () => ({
  useCheckInDone: () => ({ done: vi.fn(), cancel: vi.fn() }),
}));

const { useCheckInScreen } =
  await import('../../../packages/app/src/features/check-in-deck/use-check-in-screen');

const { CheckInConfirmSheet } =
  await import('../../../packages/app/src/features/check-in-deck/components/check-in-confirm-sheet');
const { CheckInBar } =
  await import('../../../packages/app/src/features/check-in-deck/components/check-in-bar');
const { CheckInHead } =
  await import('../../../packages/app/src/features/check-in-deck/components/check-in-head');
const { CheckInWho } =
  await import('../../../packages/app/src/features/check-in-deck/components/check-in-who');
const { gdDockHeld } = await import('../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold');
const { TamaguiProvider } = await import('tamagui');
const { createFailedSaves } = await import('../../../packages/app/src/provider/failed-saves');
const { clearKeptValues } = await import('../../../packages/app/src/features/shell/kept-values');
const presence = await import('../../../packages/app/src/features/shell/session-presence');
const { config } = await import('@gymos/ui/tamagui-config');

const VERDICT = { type: 'HOLD', confidence: 0.9, reasons: ['On pace'] };
type Row = Record<string, unknown> & { id: string; status: string };
const dueRow = (id: string, scheduledFor: string): Row => ({
  id,
  clientId: 'c1',
  goalId: 'g1',
  scheduledFor,
  completedAt: null,
  vitalsId: null,
  adherenceRating: null,
  coachNotes: null,
  engineOutput: null,
  status: 'DUE',
});
const doneRow = (id: string, over: Record<string, unknown>): Row => ({
  ...dueRow(id, '2026-12-21'),
  status: 'COMPLETED',
  adherenceRating: 4,
  engineOutput: VERDICT,
  weightKg: 84.2,
  ...over,
});

const FORM = '/clients/c1/check-in';
const CLIENT = '/clients/c1';

let rows: Row[] = [];
let sent: Record<string, unknown>[] = [];
let edits: unknown[] = [];
let applies: { key: string | null; body: unknown }[] = [];
let lists = 0;
let listFails = false;
let listStatus = 500;
let savedStatus = 200;
let answers: (() => Response | Promise<Response>)[] = [];
let held: Promise<void> | undefined;
let asked: string[] = [];
let root: Root | undefined;
let queryClient: QueryClient;
let saves: ReturnType<typeof createFailedSaves>;
let coach = 'coach-1';
let prefs: object = {};
let host: HTMLElement;
let isSheetDrawn = false;
let isChromeDrawn = false;
let isGoneAfterList = false;
let isOneGone = false;
let screen: ReturnType<typeof useCheckInScreen>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': status < 400 ? 'application/json' : 'application/problem+json' },
  });
const problem = (status: number, code: string, title: string) => () =>
  json({ type: 'about:blank', status, code, title }, status);
const completed = problem(409, 'CHECKIN_ALREADY_COMPLETED', 'This check-in was already completed');
const lost = (): Response => {
  throw new TypeError('Failed to fetch');
};

const server = (url: string, init?: RequestInit) => {
  if (init?.method === 'POST' && url.endsWith('/v1/clients/c1/check-ins')) {
    sent.push(
      JSON.parse(typeof init.body === 'string' ? init.body : '') as Record<string, unknown>,
    );
    const answer = answers.shift();
    if (answer === undefined) throw new Error('no answer left');
    return answer();
  }
  if (init?.method === 'PATCH') {
    edits.push(JSON.parse(typeof init.body === 'string' ? init.body : ''));
    const answer = answers.shift();
    if (answer === undefined) throw new Error('no answer left');
    return answer();
  }
  if (url.endsWith('/v1/clients/c1/check-ins')) {
    lists += 1;
    if (isGoneAfterList) onlineManager.setOnline(false);
    if (listFails) return problem(listStatus, 'INTERNAL', 'x')();
    return json({ items: rows });
  }
  if (url.endsWith('/v1/me')) return json({ userId: coach, unitPrefs: prefs });
  if (init?.method === 'POST' && url.endsWith('/apply')) {
    applies.push({
      key: new Headers(init.headers).get('idempotency-key'),
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    });
    const answer = answers.shift();
    if (answer === undefined) throw new Error('no answer left');
    return answer();
  }
  if (url.endsWith('/v1/check-ins/due')) return json({ items: [] });
  if (url.endsWith('/v1/clients/c1/vitals')) return json({ items: [] });
  const one = rows.find((r) => url.endsWith(`/v1/check-ins/${r.id}`));
  if (one !== undefined && isOneGone) return lost();
  if (one !== undefined)
    return savedStatus === 200 ? json(one) : problem(savedStatus, 'INTERNAL', 'x')();
  if (url.endsWith('/v1/clients/c1'))
    return json({ client: { id: 'c1', name: 'Test Client' }, goal: null, plans: [] });
  return json({});
};

const CheckIn = () => {
  screen = useCheckInScreen({ clientId: 'c1', checkInId: null });
  return isSheetDrawn || isChromeDrawn ? (
    <TamaguiProvider config={config} defaultTheme="light">
      {isSheetDrawn ? <CheckInConfirmSheet m={screen} /> : null}
      {isChromeDrawn ? (
        <>
          <CheckInHead m={screen} titleId="t" />
          <CheckInWho m={screen} />
          <CheckInBar m={screen} leaving={false} />
        </>
      ) : null}
    </TamaguiProvider>
  ) : null;
};
const page = (mode: 'visible' | 'hidden') => {
  act(() =>
    root?.render(
      <QueryClientProvider client={queryClient}>
        <Activity mode={mode}>
          <CheckIn />
        </Activity>
      </QueryClientProvider>,
    ),
  );
};
const fillIn = () => {
  act(() => screen.form.edit('weight', '84.2'));
  act(() => screen.form.edit('adherence', 4));
};
const readAgain = async () => {
  const reads = lists;
  await act(() => queryClient.invalidateQueries());
  await until(() => expect(lists).toBeGreaterThan(reads));
};
const someoneElseCompletes = () => {
  rows = [doneRow('week-1', { weightKg: 90 }), dueRow('week-2', '2026-12-28')];
};
const until = (check: () => void) =>
  vi.waitFor(
    async () => {
      await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
      check();
    },
    { timeout: 3000 },
  );
const pressPrimary = () => act(() => screen.save());
const save = () => {
  pressPrimary();
  if (screen.isConfirming) act(() => screen.confirm());
};
const failed = () => until(() => expect(screen.form.failure).not.toBeNull());

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', FORM);
  rows = [dueRow('week-1', '2026-12-21')];
  edits = [];
  applies = [];
  sent = [];
  answers = [];
  listFails = false;
  listStatus = 500;
  savedStatus = 200;
  held = undefined;
  asked = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    Promise.resolve().then(async () => {
      asked.push(url);
      if (url.endsWith('/v1/check-ins/week-1')) await held;
      return server(url, init);
    }),
  );
  coach = 'coach-1';
  prefs = {};
  isChromeDrawn = false;
  isGoneAfterList = false;
  isOneGone = false;
  Reflect.set(Element.prototype, 'animate', () =>
    Object.assign(new EventTarget(), { finished: Promise.resolve(), cancel: () => undefined }),
  );
  toasts.clear();
  clearKeptValues();
  document.cookie = 'gymos_hint=9999999999.9999999999';
  presence.setSessionPresence(true);
  saves = createFailedSaves(vi.fn());
  queryClient = new QueryClient({
    mutationCache: saves.mutationCache,
    defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  page('visible');
  await until(() => expect(screen.mode).toBe('form'));
});

afterEach(() => {
  act(() => root?.unmount());
  host.remove();
  isSheetDrawn = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the check-in form and the check-in it completes (O543)', () => {
  beforeEach(fillIn);

  it('names the check-in it shows', async () => {
    answers = [completed];
    save();
    await failed();
    expect(sent[0]).toEqual({
      vitals: { weightKg: 84.2 },
      adherenceRating: 4,
      checkInId: 'week-1',
    });
  });

  it('after a lost answer, tries the same check-in again and shows it as saved', async () => {
    answers = [lost, completed];
    save();
    await failed();
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    await readAgain();
    expect(screen.around.due?.id).toBe('week-1');

    save();
    await until(() => expect(screen.mode).toBe('done'));
    expect(sent.map((b) => b.checkInId)).toEqual(['week-1', 'week-1']);
    expect(screen.row?.id).toBe('week-1');
  });

  it.each([
    ['another weight', { weightKg: 84.3 }],
    ['another adherence', { adherenceRating: 3 }],
    ['a reading this form left out', { restingHr: 61 }],
    ['other notes', { coachNotes: 'Slept badly' }],
  ])('says it was already completed when it holds %s', async (_name, over) => {
    answers = [completed];
    rows = [doneRow('week-1', over), dueRow('week-2', '2026-12-28')];
    save();
    await failed();
    expect(screen.form.failure).toEqual({
      title: 'This check-in was already completed.',
      sentence: 'Open it to see the verdict.',
      open: 'week-1',
    });
    expect(screen.mode).toBe('form');
    expect(screen.form.values.weight).toBe('84.2');
  });

  it('shows the check-in as saved when the server says it already was', async () => {
    answers = [lost, problem(409, 'ALREADY_SAVED', 'This was already saved')];
    save();
    await failed();
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
    await until(() => expect(screen.mode).toBe('done'));
    expect(screen.row?.id).toBe('week-1');
  });

  it('may be saved when its key was used before', async () => {
    answers = [problem(422, 'IDEMPOTENCY_CONFLICT', 'This key was already used')];
    save();
    await failed();
    expect(screen.form.failure).toEqual({
      title: 'Something went wrong on the server.',
      sentence: 'The check-in may be saved.',
    });
  });

  it('takes the one now due after the server refused the first', async () => {
    answers = [problem(422, 'NO_DUE_CHECKIN', 'No check-in is due'), completed];
    rows = [dueRow('week-9', '2026-12-28')];
    save();
    await failed();
    await until(() => expect(screen.around.due?.id).toBe('week-9'));
    save();
    await until(() => expect(sent).toHaveLength(2));
    expect(sent.map((b) => b.checkInId)).toEqual(['week-1', 'week-9']);
  });
});

describe('the confirmation before a save (5.11.1)', () => {
  const failure = problem(500, 'INTERNAL', 'Something went wrong on our side');
  const primary = { focus: vi.fn() };
  const weight = { focus: vi.fn(), select: vi.fn(), scrollIntoView: vi.fn() };
  const doneWeekOne = async () => {
    fillIn();
    answers = [() => json({ checkInId: 'week-1', verdict: VERDICT })];
    rows = [doneRow('week-1', {})];
    save();
    await until(() => expect(screen.mode).toBe('done'));
  };

  beforeEach(() => {
    vi.clearAllMocks();
    screen.primaryRef.current = primary;
    screen.form.target('weight')(weight);
  });

  it('asks before anything is sent, and sends once confirmed', async () => {
    fillIn();
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
    expect(screen.form.phase).toBe('idle');
    expect(primary.focus).toHaveBeenCalled();
    expect(sent).toHaveLength(0);
    answers = [failure];
    act(() => screen.confirm());
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.phase).toBe('waiting');
    await failed();
    expect(sent).toHaveLength(1);
  });

  it('sends once when the button is pressed twice', async () => {
    fillIn();
    pressPrimary();
    answers = [failure];
    act(() => {
      screen.confirm();
    });
    act(() => screen.confirm());
    await failed();
    act(() => screen.confirm());
    expect(sent).toHaveLength(1);
  });

  it('shows a problem in the form first, with no question', () => {
    act(() => screen.form.edit('weight', '84.2'));
    pressPrimary();
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.adherenceError).toBeDefined();
  });

  it('closes with nothing sent or lost', () => {
    fillIn();
    pressPrimary();
    act(() => screen.closeConfirm());
    expect(screen.isConfirming).toBe(false);
    expect(weight.focus).not.toHaveBeenCalled();
    expect(screen.form.values).toMatchObject({ weight: '84.2', adherence: 4 });
    expect(sent).toHaveLength(0);
  });

  it('"Check again" goes to the weight with its text selected', async () => {
    fillIn();
    pressPrimary();
    act(() => screen.checkAgain());
    expect(screen.isConfirming).toBe(false);
    await until(() => expect(weight.select).toHaveBeenCalled());
    expect(weight.focus).toHaveBeenCalled();
    expect(weight.scrollIntoView).toHaveBeenCalledWith(
      expect.objectContaining({ block: 'center' }),
    );
    expect(sent).toHaveLength(0);
  });

  it('"Try again" sends the same answers without asking', async () => {
    fillIn();
    answers = [failure, failure];
    save();
    await failed();
    pressPrimary();
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.phase).toBe('waiting');
    await until(() => expect(sent).toHaveLength(2));
  });

  it('asks again once an answer changed after a failed save', async () => {
    fillIn();
    answers = [failure];
    save();
    await failed();
    act(() => screen.form.edit('notes', 'Slept badly'));
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
    expect(sent).toHaveLength(1);
  });

  it('comes before the offline message', () => {
    act(() => onlineManager.setOnline(false));
    fillIn();
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
    expect(screen.form.failure).toBeNull();
    act(() => screen.confirm());
    expect(screen.form.failure?.title).toBe("You're offline.");
    act(() => onlineManager.setOnline(true));
  });

  it('comes before the look-up, which does not ask again', async () => {
    rows = [];
    await readAgain();
    await until(() => expect(screen.around.due).toBeNull());
    fillIn();
    answers = [lost];
    save();
    await failed();
    rows = [doneRow('week-1', { completedAt: '2026-12-21T09:00:00Z' })];
    const reads = lists;
    pressPrimary();
    expect(screen.isConfirming).toBe(false);
    await until(() => expect(screen.mode).toBe('done'));
    expect(lists).toBeGreaterThan(reads);
    expect(sent).toHaveLength(1);
  });

  it('asks on Edit inputs too, also when nothing but the notes changed', async () => {
    await doneWeekOne();
    act(() => screen.startEdit());
    act(() => screen.form.edit('notes', 'Slept badly'));
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
    expect(screen.form.phase).toBe('idle');
  });

  it('leaves the weight out when only the notes changed, so a newer one stays (issue 860)', async () => {
    await doneWeekOne();
    rows = [doneRow('week-1', { weightKg: 82.54 })];
    await readAgain();
    act(() => screen.startEdit());
    expect(screen.form.values.weight).toBe('82.5');
    rows = [doneRow('week-1', { weightKg: 90 })];
    await readAgain();
    act(() => screen.form.edit('notes', 'Slept badly'));
    answers = [failure];
    save();
    await failed();
    expect(edits).toEqual([{ vitals: {}, adherenceRating: 4, coachNotes: 'Slept badly' }]);
  });

  it('refuses a weight with two decimals: no question, focus on the field, nothing sent', async () => {
    const focus = vi.fn();
    fillIn();
    screen.form.target('weight')({ focus });
    act(() => screen.form.edit('weight', '82.55'));
    pressPrimary();
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.errors.weight).toBe('Enter a weight with one decimal at most');
    await until(() => expect(focus).toHaveBeenCalled());
    expect(sent).toHaveLength(0);
    act(() => screen.form.edit('weight', '82.5'));
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
  });

  it('is gone, for good, when the check-in being corrected no longer loads', async () => {
    await doneWeekOne();
    act(() => screen.startEdit());
    act(() => screen.form.edit('weight', '84.5'));
    pressPrimary();
    expect(screen.isConfirming).toBe(true);
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    listFails = true;
    listStatus = 403;
    await act(() => queryClient.invalidateQueries());
    await until(() => expect(screen.mode).toBe('failed'));
    expect(screen.isConfirming).toBe(false);
    act(() => screen.confirm());
    expect(screen.form.phase).toBe('idle');
    expect(sent).toHaveLength(1);
    listFails = false;
    await act(() => queryClient.invalidateQueries());
    await until(() => expect(screen.mode).toBe('edit'));
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.values.weight).toBe('84.5');
  });

  it('shows the note when the saved check-in is refused, not when its refresh breaks', async () => {
    await doneWeekOne();
    const refresh = async (status: number) => {
      savedStatus = status;
      asked = [];
      await act(() => queryClient.invalidateQueries());
      await until(() =>
        expect(asked.some((url) => url.endsWith('/v1/check-ins/week-1'))).toBe(true),
      );
    };
    await refresh(500);
    expect(screen.mode).toBe('done');
    await refresh(403);
    expect(screen.mode).toBe('failed');
    await refresh(200);
    await until(() => expect(screen.mode).toBe('done'));
  });

  it('is closed after leaving the page and coming back', () => {
    fillIn();
    pressPrimary();
    page('hidden');
    page('visible');
    expect(screen.isConfirming).toBe(false);
    expect(screen.form.values).toMatchObject({ weight: '84.2', adherence: 4 });
    expect(sent).toHaveLength(0);
  });

  describe('drawn', () => {
    const buttons = () => [
      ...document.querySelectorAll<HTMLElement>('[role=alertdialog] [role=button]'),
    ];
    const names = () => buttons().map((b) => b.textContent);
    const drawn = () => {
      isSheetDrawn = true;
      page('visible');
    };

    const lastWeek = async () => {
      rows = [
        { ...doneRow('week-0', { weightKg: 84 }), scheduledFor: '2026-12-14' },
        dueRow('week-1', '2026-12-21'),
      ];
      await readAgain();
    };

    it('starts on the primary for a usual weight', async () => {
      drawn();
      fillIn();
      pressPrimary();
      expect(names()).toEqual(['Check again', 'Get verdict']);
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      await until(() => expect(document.activeElement).toBe(buttons()[1]));
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });

    it('starts on "Check again" for an unusual weight', async () => {
      await lastWeek();
      drawn();
      fillIn();
      act(() => screen.form.edit('weight', '48.2'));
      pressPrimary();
      expect(document.querySelector('[role=alertdialog]')?.textContent).toContain(
        'more than 5% away',
      );
      await until(() => expect(document.activeElement).toBe(buttons()[0]));
    });

    it('says "Save and re-run" on Edit inputs', async () => {
      await doneWeekOne();
      drawn();
      act(() => screen.startEdit());
      pressPrimary();
      expect(names()).toEqual(['Check again', 'Save and re-run']);
      await until(() => expect(document.activeElement).toBe(buttons()[1]));
    });

    it('is described by the line under the title, and by the warning for an unusual weight', async () => {
      const spoken = () =>
        (document.querySelector('[role=alertdialog]')?.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map((id) => document.getElementById(id)?.textContent);
      const uses = 'The verdict and the next plan use this weight.';
      await lastWeek();
      drawn();
      fillIn();
      pressPrimary();
      expect(spoken()).toEqual([expect.stringContaining(uses)]);
      act(() => screen.closeConfirm());
      act(() => screen.form.edit('weight', '48.2'));
      pressPrimary();
      expect(spoken()).toEqual([
        uses,
        expect.stringContaining('That is more than 5% away from the last weight.'),
      ]);
    });

    describe('in its first half second', () => {
      let clock = 0;
      const after = (ms: number) => {
        clock = opened + ms;
      };
      let opened = 0;
      const fire = (el: Element | null | undefined, e: Event, at = clock) => {
        Object.defineProperty(e, 'timeStamp', { value: at });
        act(() => {
          el?.dispatchEvent(e);
        });
        return e;
      };
      const all = { bubbles: true, cancelable: true };
      const click = (el: Element | null | undefined, detail = 0, at = clock) =>
        fire(el, new MouseEvent('click', { ...all, detail }), at);
      const down = (el: Element | null | undefined, isPrimary = true, at = clock) =>
        fire(el, Object.assign(new Event('pointerdown', all), { isPrimary }), at);
      const key = (el: Element | undefined, init: KeyboardEventInit) =>
        fire(el, new KeyboardEvent('keydown', { ...all, ...init }));
      const scrim = () =>
        document.querySelector('[role=alertdialog]')?.parentElement?.previousElementSibling;
      const primary = () => buttons()[1];
      const ask = (typed = '84.2') => {
        drawn();
        fillIn();
        act(() => screen.form.edit('weight', typed));
        pressPrimary();
        expect(screen.isConfirming).toBe(true);
      };
      const isNotSaved = () => {
        expect(screen.isConfirming).toBe(true);
        expect(screen.form.phase).toBe('idle');
        expect(sent).toHaveLength(0);
      };
      const isSaved = async () => {
        expect(screen.isConfirming).toBe(false);
        await until(() => expect(sent).toHaveLength(1));
      };

      beforeEach(() => {
        opened = performance.now();
        clock = opened;
        vi.spyOn(performance, 'now').mockImplementation(() => clock);
        answers = [failure];
      });

      it.each([80, 400])('does not save by a tap %i ms after it opened', (ms) => {
        ask();
        after(ms);
        down(primary());
        click(primary(), 1);
        isNotSaved();
      });

      it('saves by a tap 700 ms after it opened', async () => {
        ask();
        after(700);
        down(primary());
        click(primary(), 1);
        await isSaved();
      });

      it('goes by when the finger went down, not up', async () => {
        ask();
        after(420);
        down(primary());
        after(560);
        click(primary(), 1);
        isNotSaved();
        after(700);
        down(primary());
        click(primary(), 1);
        await isSaved();
      });

      it('goes by the first finger when a second one lands on the button', () => {
        ask();
        after(420);
        down(primary());
        after(520);
        down(primary(), false);
        after(560);
        click(primary(), 1);
        isNotSaved();
      });

      it('does not save by a tap that a busy page delivers late', () => {
        ask();
        after(270);
        const tapped = clock;
        after(1000);
        down(primary(), true, tapped);
        click(primary(), 1, tapped + 40);
        isNotSaved();
      });

      it.each([
        ['Space', ' ', 200, 900],
        ['Enter', 'Enter', 200, 200],
      ])('does not save by %s that went down in it', (_, held, from, to) => {
        ask();
        after(from);
        key(primary(), { key: held });
        after(to);
        click(primary());
        isNotSaved();
      });

      it('takes a click with no press before it, as a screen reader sends, by its own time', async () => {
        ask();
        after(300);
        click(primary());
        isNotSaved();
        down(primary());
        key(primary(), { key: ' ' });
        fire(primary(), new FocusEvent('focusout', all));
        after(700);
        click(primary());
        await isSaved();
      });

      it('waits again each time it opens', () => {
        ask();
        act(() => screen.closeConfirm());
        after(5000);
        opened = clock;
        pressPrimary();
        after(80);
        down(primary());
        click(primary(), 1);
        isNotSaved();
      });

      it('does not save an unusual weight either', async () => {
        await lastWeek();
        ask('48.2');
        after(420);
        down(primary());
        after(560);
        click(primary(), 1);
        isNotSaved();
      });

      it('does not close by a press outside, and does afterwards', () => {
        ask();
        after(420);
        down(scrim());
        after(560);
        click(scrim(), 1);
        isNotSaved();
        after(700);
        down(scrim());
        click(scrim(), 1);
        expect(screen.isConfirming).toBe(false);
      });

      it('lets "Check again" and Escape work at once', () => {
        ask();
        after(80);
        down(buttons()[0]);
        click(buttons()[0], 1);
        expect(screen.isConfirming).toBe(false);
        pressPrimary();
        after(160);
        key(primary(), { key: 'Escape' });
        expect(screen.isConfirming).toBe(false);
      });

      it('waits as long with reduced motion', () => {
        vi.stubGlobal('matchMedia', (media: string) => ({
          media,
          matches: media.includes('reduce'),
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }));
        ask();
        after(400);
        down(primary());
        click(primary(), 1);
        isNotSaved();
      });

      it('never takes the repeats of a held key, nor touches keys outside', () => {
        ask();
        after(5000);
        for (const held of ['Enter', ' '])
          expect(key(primary(), { key: held, repeat: true }).defaultPrevented).toBe(true);
        expect(key(primary(), { key: 'Enter' }).defaultPrevented).toBe(false);
        expect(
          fire(document.body, new KeyboardEvent('keydown', { ...all, key: 'Enter', repeat: true }))
            .defaultPrevented,
        ).toBe(false);
      });
    });
  });

  it('is gone when another check-in is opened', async () => {
    await doneWeekOne();
    act(() => screen.startEdit());
    pressPrimary();
    window.history.pushState(null, '', FORM);
    page('visible');
    await until(() => expect(screen.mode).toBe('form'));
    expect(screen.isConfirming).toBe(false);
  });
});

describe('a check-in sent while none was due on screen', () => {
  const saved = problem(409, 'ALREADY_SAVED', 'This was already saved');
  const MAY_BE_SAVED = {
    title: 'Something went wrong on the server.',
    sentence: 'The check-in may be saved.',
  };
  const COMPLETED = {
    title: 'This check-in was already completed.',
    sentence: 'Open it to see the verdict.',
    open: 'week-1',
  };
  const week0 = doneRow('week-0', {
    scheduledFor: '2026-12-14',
    completedAt: '2026-12-14T09:00:00Z',
  });
  const week1 = (over = {}) =>
    doneRow('week-1', { completedAt: '2026-12-21T09:00:00Z', weightKg: 84.2, ...over });
  const week2 = dueRow('week-2', '2026-12-28');
  const ids = () => sent.map((b) => b.checkInId);
  const press = async () => {
    save();
    await until(() => expect(screen.form.phase).toBe('idle'));
  };

  beforeEach(async () => {
    rows = [week0];
    await readAgain();
    await until(() => expect(screen.around.due).toBeNull());
    fillIn();
    answers = [lost, saved];
    await press();
    expect(ids()).toEqual([undefined]);
  });

  it('opens the one it completed on the next press, and sends nothing more', async () => {
    rows = [week0, week1(), week2];
    save();
    await until(() => expect(screen.mode).toBe('done'));
    expect(screen.row?.id).toBe('week-1');
    expect(ids()).toEqual([undefined]);
  });

  it('is not taken for the week before, which holds the same', async () => {
    await press();
    expect(ids()).toEqual([undefined, undefined]);
    expect(screen.mode).toBe('form');
    expect(screen.form.failure).toEqual(MAY_BE_SAVED);
  });

  it('is sent again as it was when nothing newer is completed', async () => {
    rows = [week0, dueRow('week-1', '2026-12-21')];
    await readAgain();
    await until(() => expect(screen.around.due?.id).toBe('week-1'));
    await press();
    expect(ids()).toEqual([undefined, undefined]);
    expect(screen.form.failure).toEqual(MAY_BE_SAVED);
  });

  it('offers the newer one that holds something else, and sends nothing more', async () => {
    rows = [week0, week1({ weightKg: 90 }), week2];
    await readAgain();
    await until(() => expect(screen.around.due?.id).toBe('week-2'));
    await press();
    await press();
    expect(ids()).toEqual([undefined]);
    expect(screen.form.failure).toEqual(COMPLETED);
    expect(screen.mode).toBe('form');

    rows = [week0, week1(), week2];
    save();
    await until(() => expect(screen.mode).toBe('done'));
    expect(ids()).toHaveLength(1);
  });

  it.each([true, false])(
    'offers the one it completed after an answer changed (list read again: %s)',
    async (isReadAgain) => {
      rows = [week0, week1(), week2];
      if (isReadAgain) {
        await readAgain();
        await until(() => expect(screen.around.due?.id).toBe('week-2'));
      }
      act(() => screen.form.edit('weight', '84.5'));
      await press();
      await press();
      expect(ids()).toEqual([undefined]);
      expect(screen.form.failure).toEqual(COMPLETED);
      expect(screen.form.values.weight).toBe('84.5');
    },
  );

  it('sends changed answers when nothing newer is completed, and keeps looking first', async () => {
    rows = [week0];
    answers = [lost];
    act(() => screen.form.edit('weight', '84.5'));
    await press();
    expect(sent.map((b) => (b.vitals as { weightKg: number }).weightKg)).toEqual([84.2, 84.5]);

    rows = [week0, week1(), week2];
    await press();
    expect(ids()).toHaveLength(2);
    expect(screen.form.failure).toEqual(COMPLETED);
  });

  it('is not sent again while the check-ins do not load', async () => {
    listFails = true;
    await press();
    await press();
    expect(ids()).toEqual([undefined]);
    expect(screen.form.failure?.sentence).toBe('The check-in may be saved.');
  });

  it('is still the same save after an answer was changed and put back', async () => {
    rows = [week1(), week2];
    await readAgain();
    act(() => screen.form.edit('weight', '84.3'));
    act(() => screen.form.edit('weight', '84.2'));
    save();
    await until(() => expect(screen.mode).toBe('done'));
    expect(ids()).toEqual([undefined]);
  });

  it('is not sent again when another check-in was opened during the look-up', async () => {
    const reads = lists;
    save();
    window.history.pushState(null, '', '/clients/c1/check-ins/week-0');
    page('visible');
    await until(() => expect(lists).toBeGreaterThan(reads));
    await until(() => expect(screen.mode).toBe('done'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(ids()).toEqual([undefined]);
    expect(screen.row?.id).toBe('week-0');
    expect(screen.alert).toBe('');
  });

  it('is forgotten when the form is discarded', async () => {
    rows = [week1(), week2];
    act(() => screen.discard());
    await until(() => expect(screen.around.due?.id).toBe('week-2'));
    fillIn();
    answers = [completed];
    await press();
    expect(ids()).toEqual([undefined, 'week-2']);
  });
});

describe('a save that may have landed, then a refusal (O587)', () => {
  const MAY_BE_SAVED = {
    title: 'Something went wrong on the server.',
    sentence: 'The check-in may be saved.',
  };
  const setOnline = (online: boolean) => act(() => onlineManager.setOnline(online));

  beforeEach(async () => {
    fillIn();
    answers = [
      problem(500, 'INTERNAL', 'Something went wrong on our side'),
      problem(422, 'NO_DUE_CHECKIN', 'No check-in is due'),
    ];
    save();
    await until(() => expect(screen.form.failure).toEqual(MAY_BE_SAVED));
    save();
    await until(() => expect(screen.form.failure?.title).toBe('No check-in is due'));
  });
  afterEach(() => setOnline(true));

  it('still says that it may be saved after a 429', async () => {
    answers = [problem(429, 'RATE_LIMITED', 'Too many requests')];
    save();
    await until(() => expect(screen.form.failure).toEqual(MAY_BE_SAVED));
  });

  it('still says that it may be saved when pressed offline', () => {
    setOnline(false);
    save();
    expect(screen.form.failure).toEqual(MAY_BE_SAVED);
    expect(sent).toHaveLength(2);
  });

  it('forgets it once an answer in the form changes', () => {
    act(() => screen.form.edit('weight', '83.9'));
    setOnline(false);
    save();
    expect(screen.form.failure?.title).toBe("You're offline.");
  });
});

describe('the check-in a draft belongs to (O543)', () => {
  const saysAlreadyCompleted = async () => {
    answers = [completed];
    save();
    await failed();
    expect(sent.map((b) => b.checkInId)).toEqual(['week-1']);
    expect(screen.form.failure?.title).toBe('This check-in was already completed.');
    expect(screen.mode).toBe('form');
  };

  it('stays the one shown at the first edit when someone else completes it meanwhile', async () => {
    act(() => screen.form.edit('weight', '84.2'));
    someoneElseCompletes();
    await readAgain();
    expect(screen.around.due).toMatchObject({ id: 'week-1', scheduledFor: '2026-12-21' });
    expect(screen.around.weighIns).toEqual([]);
    act(() => screen.form.edit('adherence', 4));
    await saysAlreadyCompleted();
  });

  it('stays the same after leaving the page and coming back', async () => {
    fillIn();
    page('hidden');
    someoneElseCompletes();
    page('visible');
    await readAgain();
    expect(screen.form.values.weight).toBe('84.2');
    expect(screen.around.due?.id).toBe('week-1');
    await saysAlreadyCompleted();
  });

  it('is the newest one while nothing is typed', async () => {
    someoneElseCompletes();
    await readAgain();
    await until(() => expect(screen.around.due?.id).toBe('week-2'));
    fillIn();
    answers = [completed];
    save();
    await failed();
    expect(sent[0]?.checkInId).toBe('week-2');
  });

  it('is the newest one again once the form is emptied', async () => {
    act(() => screen.form.edit('weight', '84.2'));
    someoneElseCompletes();
    await readAgain();
    expect(screen.around.due?.id).toBe('week-1');
    act(() => screen.form.edit('weight', ''));
    expect(screen.around.due?.id).toBe('week-2');
  });
});

describe('"Discard check-in"', () => {
  const discardAndComeBack = () => {
    act(() => {
      screen.leaveDone();
    });
    expect(screen.sheet).not.toBeNull();
    act(() => screen.discard());
    page('hidden');
    page('visible');
  };

  it('empties the form, which is then for the check-in now due', async () => {
    fillIn();
    act(() => screen.form.edit('notes', 'Slept badly'));
    someoneElseCompletes();
    await readAgain();
    expect(screen.around.due?.id).toBe('week-1');
    discardAndComeBack();
    expect(screen.form.values).toMatchObject({ weight: '', adherence: null, notes: '' });
    expect(screen.dirty).toBe(false);
    expect(screen.around.due?.id).toBe('week-2');
  });

  it('after a lost answer, lets a new weight go to the check-in now due', async () => {
    fillIn();
    answers = [lost, completed];
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
    await failed();
    expect(screen.around.due?.id).toBe('week-1');
    discardAndComeBack();
    expect(screen.form.failure).toBeNull();
    expect(screen.alert).toBe('');
    await until(() => expect(screen.around.due?.id).toBe('week-2'));
    act(() => screen.form.edit('weight', '83.9'));
    act(() => screen.form.edit('adherence', 3));
    save();
    await until(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ checkInId: 'week-2', vitals: { weightKg: 83.9 } });
  });

  it('puts the saved answers back in Edit inputs', async () => {
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    act(() => screen.openSaved('week-1'));
    await until(() => expect(screen.mode).toBe('done'));
    act(() => screen.startEdit());
    expect(screen.form.values.weight).toBe('84.2');
    act(() => screen.form.edit('weight', '90'));
    discardAndComeBack();
    expect(screen.form.values.weight).toBe('84.2');
    expect(screen.dirty).toBe(false);
  });
});

describe('leaving the check-in screen', () => {
  const leaveAndWait = () => {
    const find = vi.spyOn(document, 'getElementById');
    act(() => root?.unmount());
    return async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(find).not.toHaveBeenCalledWith('check-in-alert');
    };
  };

  beforeEach(fillIn);

  it('drops what a failed save still had to do', async () => {
    answers = [completed];
    save();
    await failed();
    const stayedQuiet = leaveAndWait();
    await stayedQuiet();
  });

  it('plans nothing for an answer that arrives afterwards', async () => {
    let release: () => void = vi.fn();
    held = new Promise<void>((resolve) => {
      release = resolve;
    });
    rows = [doneRow('week-1', { weightKg: 90 }), dueRow('week-2', '2026-12-28')];
    answers = [completed];
    save();
    await until(() => expect(asked.some((url) => url.endsWith('/v1/check-ins/week-1'))).toBe(true));
    const stayedQuiet = leaveAndWait();
    release();
    await stayedQuiet();
  });
});

describe('opening the check-in form again in the same tab', () => {
  const goTo = (path: string, mode: 'visible' | 'hidden') => {
    window.history.pushState(null, '', path);
    page(mode);
  };
  const done = () => until(() => expect(screen.mode).toBe('done'));
  const answered = () => until(() => expect(asked).toContain('/v1/check-ins/week-1'));
  const saveWeekOne = () => {
    fillIn();
    answers = [() => json({ checkInId: 'week-1', verdict: VERDICT })];
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
  };

  it('shows an empty form for the check-in now due after a saved one', async () => {
    saveWeekOne();
    await done();
    expect(window.location.pathname).toBe('/clients/c1/check-ins/week-1');
    goTo(CLIENT, 'hidden');
    goTo(FORM, 'visible');
    expect(screen.mode).toBe('form');
    expect(screen.form.values).toMatchObject({ weight: '', adherence: null });
    expect(screen.form.phase).toBe('idle');
    await until(() => expect(screen.around.due?.id).toBe('week-2'));
    expect(screen.say).toBe('');
  });

  it('shows the finished check-in again when its own address comes back', async () => {
    saveWeekOne();
    await done();
    goTo(CLIENT, 'hidden');
    goTo('/clients/c1/check-ins/week-1', 'visible');
    expect(screen.mode).toBe('done');
    goTo(FORM, 'visible');
    expect(screen.mode).toBe('form');
    goTo('/clients/c1/check-ins/week-1', 'visible');
    await done();
    expect(screen.row?.id).toBe('week-1');
  });

  it('leaves the address alone, and starts afresh, when left before the verdict shows', async () => {
    saveWeekOne();
    await answered();
    goTo(CLIENT, 'hidden');
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    expect(window.location.pathname).toBe(CLIENT);
    goTo(FORM, 'visible');
    expect(screen.mode).toBe('form');
    expect(screen.form.values.weight).toBe('');
    expect(screen.form.phase).toBe('idle');
  });

  it('leaves the address alone once the screen is gone', async () => {
    saveWeekOne();
    await answered();
    act(() => root?.unmount());
    root = undefined;
    await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    expect(window.location.pathname).toBe(FORM);
  });

  it('leaves the address alone when the answer arrives after the coach left', async () => {
    let release: () => void = () => undefined;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    fillIn();
    answers = [() => slow.then(() => json({ checkInId: 'week-1', verdict: VERDICT }))];
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
    await until(() => expect(answers).toHaveLength(0));
    goTo(CLIENT, 'hidden');
    release();
    await act(() => new Promise((resolve) => setTimeout(resolve, 900)));
    expect(window.location.pathname).toBe(CLIENT);
    goTo(FORM, 'visible');
    await done();
    expect(window.location.pathname).toBe('/clients/c1/check-ins/week-1');
  });

  describe('while an edit left behind still waits for its answer', () => {
    const editLeaveAndType = async (answer: () => Response) => {
      let release: () => void = () => undefined;
      const slow = new Promise<void>((resolve) => {
        release = resolve;
      });
      saveWeekOne();
      await done();
      act(() => screen.startEdit());
      act(() => screen.form.edit('weight', '85'));
      let answered = false;
      answers = [
        () =>
          slow.then(() => {
            answered = true;
            return answer();
          }),
      ];
      save();
      expect(screen.form.phase).toBe('waiting');
      goTo(CLIENT, 'hidden');
      goTo(FORM, 'visible');
      act(() => screen.form.edit('weight', '83.1'));
      act(() => screen.form.edit('notes', 'Slept badly'));
      release();
      await until(() => expect(answered).toBe(true));
      await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    };
    const keepsTheNewForm = () => {
      expect(window.location.pathname).toBe(FORM);
      expect(screen.mode).toBe('form');
      expect(screen.form.values).toMatchObject({ weight: '83.1', notes: 'Slept badly' });
      expect(screen.form.phase).toBe('idle');
      expect(screen.form.failure).toBeNull();
      expect(screen.alert).toBe('');
      expect(screen.say).toBe('');
    };

    it('keeps what is typed in the new form when the edit is saved', async () => {
      await editLeaveAndType(() => json({ checkInId: 'week-1', verdict: VERDICT }));
      keepsTheNewForm();
    });

    it('keeps what is typed in the new form when the edit fails', async () => {
      await editLeaveAndType(problem(500, 'INTERNAL', 'Something went wrong on our side'));
      keepsTheNewForm();
    });
  });
});

describe('a failed save after the coach has left the check-in', () => {
  const busy = problem(429, 'RATE_LIMITED', 'Too many requests');
  const broken = problem(500, 'INTERNAL', 'Internal Server Error');
  let release: () => void;
  const hold = (answer: () => Response) => {
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    return () => slow.then(answer);
  };
  const toast = () => [...toasts.values()][0] as Stay | undefined;
  const toasted = () => until(() => expect(toast()).toBeDefined());
  const sentOut = () => until(() => expect(answers).toHaveLength(0));
  const leaveAndFail = async () => {
    await sentOut();
    page('hidden');
    release();
    await toasted();
  };
  const comeBack = async (path = FORM) => {
    window.history.replaceState(null, '', path);
    page('visible');
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  };
  const openedAnew = async () => {
    act(() => root?.unmount());
    window.history.replaceState(null, '', FORM);
    root = createRoot(host);
    page('visible');
    await until(() => expect(screen.mode).toBe('form'));
  };
  const typedAll = () => {
    fillIn();
    act(() => screen.form.edit('notes', 'Slept badly'));
  };
  const KEPT = { weight: '84.2', adherence: 4, notes: 'Slept badly' };

  it.each([
    ['refused', busy, 'error', "The check-in wasn't saved."],
    ['unanswered', lost, 'warning', 'The check-in may not be saved.'],
    ['failing on the server', broken, 'warning', 'The check-in may not be saved.'],
  ])('says it in a toast when %s', async (_how, answer, kind, message) => {
    typedAll();
    answers = [hold(answer)];
    save();
    await leaveAndFail();
    expect(toast()).toMatchObject({ kind, message, button: { label: 'Open check-in' } });
  });

  it('shows what was typed, ready to send, when the page comes back', async () => {
    typedAll();
    answers = [hold(broken)];
    save();
    await leaveAndFail();
    await comeBack();
    expect(screen.form.values).toMatchObject(KEPT);
    expect(screen.form.phase).toBe('idle');
    expect(screen.form.failure).not.toBeNull();
  });

  it('opens a new form with what was typed, until it is saved', async () => {
    typedAll();
    answers = [hold(busy)];
    save();
    await leaveAndFail();
    await openedAnew();
    expect(screen.form.values).toMatchObject(KEPT);
    expect(screen.dirty).toBe(true);

    answers = [() => json({ checkInId: 'week-1', verdict: VERDICT })];
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
    await until(() => expect(screen.mode).toBe('done'));
    await openedAnew();
    expect(screen.form.values.weight).toBe('');
  });

  it('does not fill the next form with what may already be saved', async () => {
    typedAll();
    answers = [
      hold(() => {
        rows = [
          doneRow('week-1', { completedAt: '2026-12-25T10:00:00.000Z' }),
          dueRow('week-2', '2026-12-28'),
        ];
        return broken();
      }),
    ];
    save();
    await leaveAndFail();
    await openedAnew();
    expect(screen.form.values.weight).toBe('');
  });

  describe('the look for a lost first try', () => {
    const MAYBE = {
      kind: 'warning',
      message: 'The check-in may not be saved.',
      button: { label: 'Open check-in' },
    };
    beforeEach(async () => {
      rows = [doneRow('week-0', { completedAt: '2026-12-14T09:00:00Z' })];
      await readAgain();
      await until(() => expect(screen.around.due).toBeNull());
      fillIn();
      answers = [lost];
      save();
      await failed();
    });

    it('says so when it fails after the coach left', async () => {
      listFails = true;
      save();
      page('hidden');
      await until(() => expect(toast()).toMatchObject(MAYBE));
    });

    it('says so when the page moved on and nothing was sent', async () => {
      save();
      window.history.replaceState(null, '', '/clients/c1/check-ins/week-0');
      page('visible');
      await until(() => expect(toast()).toMatchObject(MAYBE));
      expect(sent).toHaveLength(1);
    });

    it('is quiet while the failure is on screen', async () => {
      listFails = true;
      save();
      await failed();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(toasts.size).toBe(0);
    });

    it('is quiet after sign-out', async () => {
      listFails = true;
      save();
      presence.setSessionPresence(false);
      clearKeptValues();
      page('hidden');
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(toasts.size).toBe(0);
    });
  });

  describe('what is kept', () => {
    const ok = () => json({ checkInId: 'week-1', verdict: VERDICT });
    const refusedOnce = async () => {
      typedAll();
      answers = [busy];
      save();
      await failed();
    };

    it('is gone once the coach discards it', async () => {
      await refusedOnce();
      act(() => screen.discard());
      await openedAnew();
      expect(screen.form.values.weight).toBe('');
    });

    it('is gone once a save the coach left behind succeeds', async () => {
      typedAll();
      answers = [hold(ok)];
      save();
      await sentOut();
      page('hidden');
      release();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      await openedAnew();
      expect(screen.form.values.weight).toBe('');
    });

    it('is not put back while its save is out, also when an earlier save ends first', async () => {
      let endFirst = (): void => undefined;
      const first = new Promise<void>((resolve) => {
        endFirst = resolve;
      });
      typedAll();
      answers = [() => first.then(busy)];
      save();
      await sentOut();
      await openedAnew();
      typedAll();
      act(() => screen.form.edit('weight', '83'));
      answers = [hold(busy)];
      save();
      await sentOut();
      await openedAnew();
      endFirst();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(screen.form.values.weight).toBe('');
      release();
      await until(() => expect(screen.form.values.weight).toBe('83'));
    });

    it('is not put back while its save is out, and is once that fails', async () => {
      typedAll();
      answers = [hold(busy)];
      save();
      await sentOut();
      await openedAnew();
      expect(screen.form.values.weight).toBe('');
      release();
      await until(() => expect(screen.form.values).toMatchObject(KEPT));
    });

    it('is not put back in another unit', async () => {
      await refusedOnce();
      prefs = { weight: 'lb' };
      queryClient.clear();
      await openedAnew();
      expect(screen.form.values.weight).toBe('');
    });

    it('stays for a save still out when a form opened anew is discarded', async () => {
      typedAll();
      answers = [hold(busy)];
      save();
      await sentOut();
      await openedAnew();
      act(() => screen.form.edit('weight', '90'));
      act(() => void screen.leaveDone());
      act(() => screen.discard());
      release();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      await openedAnew();
      expect(screen.form.values).toMatchObject(KEPT);
    });

    it('looks for the first try before it sends again, on a page opened anew', async () => {
      const week0 = doneRow('week-0', { completedAt: '2026-12-14T09:00:00Z' });
      rows = [week0];
      await readAgain();
      await until(() => expect(screen.around.due).toBeNull());
      fillIn();
      answers = [lost];
      save();
      await failed();
      await openedAnew();
      expect(screen.form.values.weight).toBe('84.2');
      rows = [
        week0,
        doneRow('week-1', { completedAt: '2026-12-21T09:00:00Z' }),
        dueRow('week-2', '2026-12-28'),
      ];
      save();
      await until(() => expect(screen.mode).toBe('done'));
      expect(sent).toHaveLength(1);
    });

    it('puts only what the coach changed on top of the stored check-in', async () => {
      await finished();
      act(() => screen.startEdit());
      act(() => screen.form.edit('weight', '85'));
      answers = [busy];
      save();
      await failed();
      rows = [doneRow('week-1', { coachNotes: 'From the other phone' })];
      act(() => root?.unmount());
      queryClient.clear();
      window.history.replaceState(null, '', '/clients/c1/check-ins/week-1');
      root = createRoot(host);
      page('visible');
      await until(() => expect(screen.mode).toBe('done'));
      act(() => screen.startEdit());
      expect(screen.form.values).toMatchObject({ weight: '85', notes: 'From the other phone' });
    });
  });

  it('says a failure after the same page moved on to another check-in', async () => {
    typedAll();
    answers = [hold(busy)];
    save();
    await sentOut();
    rows = [doneRow('old', {}), ...rows];
    window.history.replaceState(null, '', '/clients/c1/check-ins/old');
    page('visible');
    await until(() => expect(screen.mode).toBe('done'));
    release();
    await until(() =>
      expect(toast()).toMatchObject({
        message: "The check-in wasn't saved.",
        button: { label: 'Open check-in' },
      }),
    );
  });

  describe('a message raised off screen, once the form is saved again', () => {
    const ok = () => json({ checkInId: 'week-1', verdict: VERDICT });
    const onAnotherCheckIn = async () => {
      rows = [doneRow('old', {}), ...rows];
      window.history.replaceState(null, '', '/clients/c1/check-ins/old');
      page('visible');
      await until(() => expect(screen.mode).toBe('done'));
    };
    const saveAgain = async () => {
      window.history.replaceState(null, '', FORM);
      page('visible');
      await until(() => expect(screen.mode).toBe('form'));
      typedAll();
      answers = [ok];
      save();
    };

    it('leaves, when another check-in was open', async () => {
      typedAll();
      answers = [hold(busy)];
      save();
      await sentOut();
      await onAnotherCheckIn();
      release();
      await toasted();
      await saveAgain();
      await until(() => expect(toasts.size).toBe(0));
    });

    it('leaves, when nothing was sent after the look for a first try', async () => {
      typedAll();
      rows = [doneRow('week-1', {})];
      await readAgain();
      act(() => screen.form.edit('weight', '84.2'));
      answers = [lost];
      save();
      await failed();
      save();
      rows = [doneRow('week-0', {}), dueRow('week-1', '2026-12-21')];
      window.history.replaceState(null, '', '/clients/c1/check-ins/week-0');
      page('visible');
      await toasted();
      await saveAgain();
      await until(() => expect(toasts.size).toBe(0));
    });

    it('is not raised while a newer save of the form is out', async () => {
      typedAll();
      answers = [hold(busy)];
      save();
      await sentOut();
      const endFirst = release;
      await onAnotherCheckIn();
      window.history.replaceState(null, '', FORM);
      page('visible');
      await until(() => expect(screen.mode).toBe('form'));
      typedAll();
      answers = [hold(ok)];
      save();
      await sentOut();
      endFirst();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(toasts.size).toBe(0);
      release();
    });
  });

  describe.each([
    ['the form', false],
    ['Edit inputs', true],
  ])('leaving %s while its save runs', (_name, isEdit) => {
    const saved = () => json({ checkInId: 'week-1', verdict: VERDICT });
    const go = vi.fn();
    const start = async (answer: () => Response) => {
      if (isEdit) {
        await finished();
        act(() => screen.startEdit());
        act(() => screen.form.edit('weight', '85'));
      } else typedAll();
      isChromeDrawn = true;
      page('visible');
      answers = [hold(answer)];
      save();
      await sentOut();
    };
    const buttons = () =>
      [...host.querySelectorAll<HTMLElement>('[role="button"], button')].filter((b) =>
        /^(Cancel$|Back to )/.test(b.getAttribute('aria-label') ?? b.textContent),
      );
    const off = () =>
      buttons().map(
        (b) => b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('disabled'),
      );
    const answer = async () => {
      release();
      await until(() => expect(screen.form.phase).not.toBe('waiting'));
    };
    beforeEach(() => go.mockClear());

    it.each([
      ['works', saved],
      ['fails', busy],
    ])('has Cancel and Back off until the save %s', async (_how, result) => {
      await start(result);
      expect(off()).toEqual([true, true, true]);
      for (const button of buttons()) act(() => button.click());
      expect(screen.sheet).toBeNull();
      await answer();
      expect(off()).not.toContain(true);
    });

    it('goes where the dock was pressed to once it is saved, asking nothing', async () => {
      await start(saved);
      let held = false;
      act(() => {
        held = gdDockHeld(go);
      });
      expect(held).toBe(true);
      expect(go).not.toHaveBeenCalled();
      await answer();
      await until(() => expect(go).toHaveBeenCalledTimes(1));
      expect(screen.sheet).toBeNull();
    });

    it('stays when the save fails after a dock press', async () => {
      await start(busy);
      act(() => void gdDockHeld(go));
      expect(screen.sheet).toBeNull();
      await answer();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(go).not.toHaveBeenCalled();
      expect(screen.form.failure).not.toBeNull();
    });

    it('waits for the answer also when a read is refused meanwhile', async () => {
      await start(busy);
      act(() => void gdDockHeld(go));
      listFails = true;
      listStatus = 403;
      await act(() => queryClient.invalidateQueries());
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(go).not.toHaveBeenCalled();
      await answer();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(go).not.toHaveBeenCalled();
    });

    it('forgets the dock press once the browser has gone to another check-in', async () => {
      await start(saved);
      act(() => void gdDockHeld(go));
      rows = [doneRow('old', {}), ...rows];
      window.history.replaceState(null, '', '/clients/c1/check-ins/old');
      page('visible');
      await until(() => expect(screen.mode).toBe('done'));
      release();
      await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
      expect(go).not.toHaveBeenCalled();
    });

    it('forgets the dock press once the page is left', async () => {
      await start(saved);
      act(() => void gdDockHeld(go));
      page('hidden');
      release();
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      page('visible');
      await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
      expect(go).not.toHaveBeenCalled();
    });

    it('forgets the dock press when the save did not work, also after a later one does', async () => {
      await start(busy);
      act(() => void gdDockHeld(go));
      await answer();
      answers = [saved];
      save();
      await until(() => expect(screen.form.phase).toBe('success'));
      await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
      expect(go).not.toHaveBeenCalled();
    });

    it('leaves the address alone once a held press has gone', async () => {
      await start(saved);
      const path = window.location.pathname;
      act(() => void gdDockHeld(go));
      release();
      await until(() => expect(screen.mode).toBe('done'));
      expect(go).toHaveBeenCalledTimes(1);
      expect(window.location.pathname).toBe(path);
    });

    it('leaves the address alone after a press made once the save is answered', async () => {
      await start(saved);
      const path = window.location.pathname;
      release();
      await until(() => expect(screen.form.phase).toBe('success'));
      act(() => void gdDockHeld(go));
      await until(() => expect(screen.mode).toBe('done'));
      expect(window.location.pathname).toBe(path);
    });

    it('asks nothing about a press once the save is answered', async () => {
      await start(saved);
      release();
      await until(() => expect(screen.form.phase).toBe('success'));
      let held = true;
      act(() => {
        held = gdDockHeld(go);
      });
      expect(held).toBe(false);
    });

    it('closes the question that was open when the save starts', async () => {
      if (isEdit) {
        await finished();
        act(() => screen.startEdit());
        act(() => screen.form.edit('weight', '85'));
      } else typedAll();
      act(() => void screen.leaveDone());
      expect(screen.sheet).not.toBeNull();
      answers = [hold(saved)];
      save();
      await sentOut();
      expect(screen.sheet).toBeNull();
      release();
    });
  });

  describe('the connection goes during a read the save waits for', () => {
    beforeEach(() =>
      queryClient.setDefaultOptions({
        queries: { retry: 1, retryDelay: 0, staleTime: 15_000 },
      }),
    );
    afterEach(() => {
      isGoneAfterList = false;
      onlineManager.setOnline(true);
    });
    const week0 = () => doneRow('week-0', { completedAt: '2026-12-14T09:00:00Z' });
    const lostOnce = async () => {
      rows = [week0()];
      await readAgain();
      await until(() => expect(screen.around.due).toBeNull());
      fillIn();
      answers = [lost];
      save();
      await failed();
    };
    const ends = async () => {
      await until(() => expect(screen.form.phase).toBe('idle'));
      expect(screen.form.failure).not.toBeNull();
      expect(screen.saving).toBe(false);
    };

    it('ends with its message when the look for the first try cannot go out', async () => {
      await lostOnce();
      isGoneAfterList = true;
      listFails = true;
      save();
      await ends();
    });

    it('ends with its message when a refresh of the list was still running', async () => {
      queryClient.setDefaultOptions({
        queries: { retry: 1, retryDelay: 100, staleTime: 15_000 },
      });
      rows = [week0()];
      await readAgain();
      await until(() => expect(screen.around.due).toBeNull());
      fillIn();
      listFails = true;
      answers = [lost];
      save();
      await failed();
      save();
      act(() => onlineManager.setOnline(false));
      await ends();
    });

    it('ends with its message when it was already saved', async () => {
      rows = [week0()];
      await readAgain();
      await until(() => expect(screen.around.due).toBeNull());
      fillIn();
      answers = [
        () => {
          onlineManager.setOnline(false);
          return problem(409, 'ALREADY_SAVED', 'This was already saved')();
        },
      ];
      save();
      await ends();
    });

    it('ends with its message when the check-in it found cannot be read', async () => {
      await lostOnce();
      rows = [
        week0(),
        doneRow('week-1', { completedAt: '2026-12-21T09:00:00Z' }),
        dueRow('week-2', '2026-12-28'),
      ];
      isGoneAfterList = true;
      isOneGone = true;
      save();
      await ends();
    });
  });

  it('forgets on sign-out', async () => {
    typedAll();
    answers = [hold(busy)];
    save();
    await leaveAndFail();
    clearKeptValues();
    await openedAnew();
    expect(screen.form.values.weight).toBe('');
  });

  it('stores and shows nothing for another coach when the failure arrives late', async () => {
    typedAll();
    answers = [hold(broken)];
    save();
    await sentOut();
    page('hidden');
    presence.setSessionPresence(false);
    queryClient.clear();
    saves.clear();
    clearKeptValues();
    coach = 'coach-2';
    presence.setSessionPresence(true);
    release();
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    expect(toasts.size).toBe(0);
    await openedAnew();
    expect(screen.form.values.weight).toBe('');
  });

  it('stays quiet while the coach is on the page', async () => {
    typedAll();
    answers = [broken];
    save();
    await failed();
    expect(toasts.size).toBe(0);
  });

  it('says it when the coach leaves during the look for a lost first try', async () => {
    typedAll();
    rows = [doneRow('week-1', {})];
    await readAgain();
    act(() => screen.form.edit('weight', '84.2'));
    answers = [lost];
    save();
    await failed();
    answers = [hold(busy)];
    save();
    page('hidden');
    await leaveAndFail();
    await comeBack();
    expect(screen.form.phase).toBe('idle');
  });

  const finished = async () => {
    typedAll();
    answers = [() => json({ checkInId: 'week-1', verdict: VERDICT })];
    rows = [doneRow('week-1', {}), dueRow('week-2', '2026-12-28')];
    save();
    await until(() => expect(screen.mode).toBe('done'));
  };

  it('says it for an edit and re-run, and Edit inputs holds what was typed', async () => {
    await finished();
    act(() => screen.startEdit());
    act(() => screen.form.edit('weight', '85'));
    answers = [hold(busy)];
    save();
    await leaveAndFail();
    expect(toast()).toMatchObject({
      message: "The check-in wasn't saved.",
      button: { label: 'Open check-in' },
    });
    act(() => root?.unmount());
    root = createRoot(host);
    window.history.replaceState(null, '', '/clients/c1/check-ins/week-1');
    page('visible');
    await until(() => expect(screen.row?.id).toBe('week-1'));
    act(() => screen.startEdit());
    expect(screen.form.values.weight).toBe('85');
    expect(screen.dirty).toBe(true);
  });

  it.each([
    ['refused', busy, 'error', "The adjustment wasn't applied."],
    ['failing on the server', broken, 'warning', 'The adjustment may not be applied.'],
  ])('says it for an adjustment %s', async (_how, answer, kind, message) => {
    await finished();
    answers = [hold(answer)];
    act(() => screen.runApply());
    await leaveAndFail();
    expect(toast()).toMatchObject({ kind, message, button: { label: 'Open check-in' } });
    await comeBack('/clients/c1/check-ins/week-1');
    expect(screen.applyPhase).toBe('idle');
    expect(screen.applyError).not.toBeNull();
  });

  it('drops the old alert once an adjustment works', async () => {
    await finished();
    answers = [broken];
    act(() => screen.runApply());
    await until(() => expect(screen.alert).toContain('A new draft may be ready'));
    answers = [() => json({ plan: { version: 2 }, diff: [] })];
    act(() => screen.runApply());
    expect(screen.alert).toBe('');
  });

  it('drops the old alert on another check-in', async () => {
    await finished();
    answers = [broken];
    act(() => screen.runApply());
    await until(() => expect(screen.alert).not.toBe(''));
    act(() => screen.openSaved('week-1'));
    expect(screen.alert).toBe('');
  });

  it('fails an adjustment at once while offline', async () => {
    await finished();
    onlineManager.setOnline(false);
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    act(() => screen.runApply());
    await until(() => expect(screen.applyPhase).toBe('idle'));
    expect(screen.applyError).toBe(
      'Adjustment generation failed. The verdict is saved and the plan is unchanged.',
    );
    onlineManager.setOnline(true);
  });

  describe('an adjustment for a client who needs a reason', () => {
    const REASON = 'Cleared by a doctor';
    const gate = () =>
      json(
        {
          type: 'about:blank',
          status: 422,
          code: 'BLOCKED_REQUIRES_OVERRIDE',
          title: 'Adjustment generation failed',
          detail: 'PREGNANCY',
        },
        422,
      );
    const unsolved = problem(422, 'SOLVER_FAILED', 'Adjustment generation failed');
    const drafted = () => json({ plan: { version: 2 }, diff: [] });
    const asked = async () => {
      await finished();
      answers = [gate];
      act(() => screen.runApply());
      await until(() => expect(screen.reason.open).toBe(true));
    };
    const give = (reason = REASON) => {
      act(() => screen.reason.set(reason));
      act(() => screen.reason.act());
    };
    const idle = () => until(() => expect(screen.applyPhase).toBe('idle'));

    it('asks in the words of the plan page, and shows no failure', async () => {
      await asked();
      expect(screen.reason).toMatchObject({
        line: 'A new draft is not started by itself for a client who is pregnant. Your reason is kept in the audit log.',
        actLabel: 'Override and build',
        value: '',
      });
      expect(screen.applyPhase).toBe('idle');
      expect(screen.applyError).toBeNull();
      expect(screen.alert).toBe('');
      expect(applies.map((a) => a.body)).toEqual([undefined]);
    });

    it('sends the reason as a new request, and shows the draft', async () => {
      await asked();
      answers = [drafted];
      give();
      expect(screen.reason.open).toBe(false);
      await until(() => expect(screen.applied?.plan.version).toBe(2));
      expect(applies.map((a) => a.body)).toEqual([undefined, { override: { reason: REASON } }]);
      expect(applies[1]?.key).not.toBe(applies[0]?.key);
    });

    it.each([
      ['no answer came', lost],
      ['the server refused it', unsolved],
    ])('keeps the reason for Try again when %s', async (_how, answer) => {
      await asked();
      answers = [answer];
      give();
      await until(() => expect(screen.applyError).not.toBeNull());
      answers = [drafted];
      act(() => screen.runApply());
      await until(() => expect(screen.applied?.plan.version).toBe(2));
      expect(applies.slice(1).map((a) => a.body)).toEqual([
        { override: { reason: REASON } },
        { override: { reason: REASON } },
      ]);
      expect(applies[2]?.key === applies[1]?.key).toBe(answer === lost);
      expect(screen.reason.open).toBe(false);
    });

    it('sends nothing for a reason that is too short', async () => {
      await asked();
      give('ok');
      expect(screen.reason).toMatchObject({ open: true, value: 'ok' });
      expect(screen.reason.error).not.toBe('');
      expect(applies).toHaveLength(1);
    });

    it('Cancel leaves the check-in as it was, and the next press asks again', async () => {
      await asked();
      act(() => screen.reason.set(REASON));
      act(() => screen.reason.close());
      expect(screen.reason.open).toBe(false);
      expect(screen.applied).toBeNull();
      expect(screen.applyError).toBeNull();
      answers = [gate];
      act(() => screen.runApply());
      await until(() => expect(screen.reason.open).toBe(true));
      expect(screen.reason.value).toBe('');
      expect(applies.map((a) => a.body)).toEqual([undefined, undefined]);
    });

    it('asks nothing for a client without a gate', async () => {
      await finished();
      answers = [drafted];
      act(() => screen.runApply());
      await until(() => expect(screen.applied?.plan.version).toBe(2));
      expect(screen.reason.open).toBe(false);
      expect(applies.map((a) => a.body)).toEqual([undefined]);
    });

    it('closes when the page is left, and drops the reason on another check-in', async () => {
      await asked();
      page('hidden');
      await comeBack('/clients/c1/check-ins/week-1');
      expect(screen.reason.open).toBe(false);

      answers = [gate];
      act(() => screen.runApply());
      await until(() => expect(screen.reason.open).toBe(true));
      answers = [busy];
      give();
      await idle();
      act(() => screen.openSaved('week-1'));
      answers = [drafted];
      act(() => screen.runApply());
      await until(() => expect(screen.applied?.plan.version).toBe(2));
      expect(applies.at(-1)?.body).toBeUndefined();
    });

    it('asks again once a re-run gave new calories', async () => {
      await asked();
      answers = [unsolved];
      give();
      await until(() => expect(screen.applyError).not.toBeNull());
      act(() => screen.startEdit());
      act(() => screen.form.edit('weight', '85'));
      answers = [() => json({ checkInId: 'week-1', verdict: VERDICT })];
      save();
      await until(() => expect(screen.mode).toBe('done'));
      answers = [gate];
      act(() => screen.runApply());
      await until(() => expect(screen.reason.open).toBe(true));
      expect(applies.at(-1)?.body).toBeUndefined();
    });

    const failedWithReason = async () => {
      await asked();
      answers = [unsolved];
      give();
      await until(() => expect(screen.applyError).not.toBeNull());
    };
    const asksAgain = async () => {
      answers = [gate];
      act(() => screen.runApply());
      await until(() => expect(screen.reason.open).toBe(true));
      expect(screen.reason.value).toBe('');
      expect(applies.at(-1)?.body).toBeUndefined();
    };

    const rerun = () => json({ checkInId: 'week-1', verdict: VERDICT });
    it.each([
      ['its answer', lost, false],
      ['its reload', rerun, true],
    ])('asks again after a re-run that lost %s', async (_what, answer, isReloadLost) => {
      await failedWithReason();
      act(() => screen.startEdit());
      act(() => screen.form.edit('weight', '85'));
      answers = [answer];
      isOneGone = isReloadLost;
      save();
      await until(() => expect(edits).toHaveLength(1));
      await act(() => new Promise((resolve) => setTimeout(resolve, 700)));
      isOneGone = false;
      act(() => {
        screen.endEdit();
      });
      if (screen.sheet !== null) act(() => screen.discard());
      await until(() => expect(screen.mode).toBe('done'));
      await asksAgain();
    });

    it('asks again after the page was left and opened again', async () => {
      await failedWithReason();
      page('hidden');
      await comeBack('/clients/c1/check-ins/week-1');
      await until(() => expect(screen.mode).toBe('done'));
      await asksAgain();
    });

    it('shows nothing when the answer comes after sign-out', async () => {
      await finished();
      answers = [hold(gate)];
      act(() => screen.runApply());
      await sentOut();
      act(() => presence.setSessionPresence(false));
      release();
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(screen.reason.open).toBe(false);
      expect(toasts.size).toBe(0);
    });

    it('writes the reason in no log and no message', async () => {
      await asked();
      answers = [hold(broken)];
      give();
      await leaveAndFail();
      expect(JSON.stringify([...toasts.values()])).not.toContain(REASON);
      expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(REASON);
      expect(window.location.href).not.toContain('Cleared');
    });
  });
});
