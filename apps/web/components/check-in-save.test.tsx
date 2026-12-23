// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('../../../packages/app/src/features/check-in/use-check-in-done', () => ({
  useCheckInDone: () => ({ done: vi.fn(), cancel: vi.fn() }),
}));

const { useCheckInScreen } =
  await import('../../../packages/app/src/features/check-in-deck/use-check-in-screen');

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

let rows: Row[] = [];
let sent: Record<string, unknown>[] = [];
let answers: (() => Response)[] = [];
let root: Root | undefined;
let queryClient: QueryClient;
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
  if (url.endsWith('/v1/clients/c1/check-ins')) return json({ items: rows });
  if (url.endsWith('/v1/check-ins/due')) return json({ items: [] });
  const one = rows.find((r) => url.endsWith(`/v1/check-ins/${r.id}`));
  if (one !== undefined) return json(one);
  if (url.endsWith('/v1/clients/c1'))
    return json({ client: { id: 'c1', name: 'Test Client' }, goal: null, plans: [] });
  return json({});
};

const CheckIn = () => {
  screen = useCheckInScreen({ clientId: 'c1', checkInId: null });
  return null;
};
const until = (check: () => void) =>
  vi.waitFor(
    async () => {
      await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
      check();
    },
    { timeout: 3000 },
  );
const save = () => act(() => screen.save());
const failed = () => until(() => expect(screen.form.failure).not.toBeNull());

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  rows = [dueRow('week-1', '2026-12-21')];
  sent = [];
  answers = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
    Promise.resolve().then(() => server(url, init)),
  );
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(document.createElement('div'));
  act(() =>
    root?.render(
      <QueryClientProvider client={queryClient}>
        <CheckIn />
      </QueryClientProvider>,
    ),
  );
  await until(() => expect(screen.mode).toBe('form'));
  act(() => screen.form.edit('weight', '84.2'));
  act(() => screen.form.edit('adherence', 4));
});

afterEach(() => {
  act(() => root?.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the check-in form and the check-in it completes (O543)', () => {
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
    await act(() => queryClient.invalidateQueries());
    await until(() => expect(screen.around.due?.id).toBe('week-2'));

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
