// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, Activity, StrictMode, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configureApiClient,
  type IntakeDraft,
  type IntakeDraftInput,
  type Me,
  type OnboardClientInput,
  type SignedClientIntake,
} from '@gymos/contracts';
import type { stayToast } from '@gymos/ui';
import { useRouteTestModel } from './use-route-test-model';

const { warn, moved, done, refused, stayed, dismissed, opened } = vi.hoisted(() => ({
  stayed: vi.fn<typeof stayToast>(),
  dismissed: vi.fn(),
  opened: vi.fn(),
  warn: vi.fn(),
  done: vi.fn(),
  refused: vi.fn(),
  moved: new Set<() => void>(),
}));

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('@gymos/ui', () => ({
  useReducedMotion: () => true,
  glassWebCss: () => '',
  toast: { warning: warn, success: done, error: refused },
  stayToast: stayed,
  dismissToast: dismissed,
  GD_FAILED: {},
  GD_UNSURE: {},
  GdStatusDisc: () => null,
  GD_SHELL: { pad: { end: 16 } },
}));
vi.mock('@gymos/platform', async (original) => ({
  ...(await original<object>()),
  GlassDeckSurface: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('../../../packages/app/src/glass-deck/use-gd-sidebar-compact', () => ({
  useGdContentStart: () => 248,
}));
vi.mock('../../../packages/app/src/glass-deck/gd-button/gd-button', () => ({
  GdButton: ({ label, disabled }: { label: string; disabled?: boolean }) => (
    <button type="button" disabled={disabled}>
      {label}
    </button>
  ),
}));
vi.mock('solito/navigation', async () => {
  const react = await import('react');
  const go = (how: 'pushState' | 'replaceState') => (href: string) => {
    window.history[how](null, '', href);
  };
  const router = { push: go('pushState'), replace: go('replaceState'), back: () => undefined };
  return {
    useRouter: () => router,
    useSearchParams: () => {
      const search = react.useSyncExternalStore(
        (listener) => {
          moved.add(listener);
          return () => moved.delete(listener);
        },
        () => window.location.search,
      );
      return new URLSearchParams(search);
    },
  };
});

const intakeScreen =
  await import('../../../packages/app/src/features/intake-deck/use-intake-screen');
const { IntakeBar } =
  await import('../../../packages/app/src/features/intake-deck/components/intake-bar');
const { useIntakeVisit } =
  await import('../../../packages/app/src/features/intake-deck/use-intake-visit');

const { askForNewIntake } =
  await import('../../../packages/app/src/features/intake-deck/intake-new-asked');
const { setSessionPresence } =
  await import('../../../packages/app/src/features/shell/session-presence');
const { shouldRetryQuery } = await import('../../../packages/app/src/provider/retry-query');
const { deviceSignOutDeps } = await import('../../../packages/app/src/features/auth/sign-out-deps');
const { createFailedSaves } = await import('../../../packages/app/src/provider/failed-saves');
const { clearKeptValues } = await import('../../../packages/app/src/features/shell/kept-values');
const { gdDockHeld } = await import('../../../packages/app/src/glass-deck/gd-dock/gd-dock-hold');

type Visit = Parameters<typeof intakeScreen.useIntakeScreen>[0];
type Model = ReturnType<typeof intakeScreen.useIntakeScreen>;
type Sent = { method: string; path: string; name: string | undefined; key: string | null };

const COACH: Me = {
  userId: 'coach-1',
  name: 'Coach',
  email: null,
  orgName: 'Gym',
  locale: 'en',
  unitPref: 'metric',
  unitPrefs: { weight: 'kg', height: 'cm', length: 'cm' },
  defaultCountry: 'PK',
  currencyPref: 'PKR',
  roles: [],
};

const draftOf = (id: string, name: string): IntakeDraft => ({
  id,
  clientName: name,
  step: 1,
  updatedAt: '2026-12-20T09:00:00.000Z',
  expiresAt: '2027-01-19T09:00:00.000Z',
  data: { client: { name, intake: { heightDisplayUnit: 'cm' } } },
});

type WireDraftInput = Pick<IntakeDraftInput, 'step'> & {
  data: { client?: { name?: string } };
};
type SavedDraft = Omit<IntakeDraft, 'data'> & Pick<WireDraftInput, 'data'>;
type WireOnboarding = Pick<OnboardClientInput, 'draftId'> & {
  client: Pick<OnboardClientInput['client'], 'name' | 'phone'> & {
    intake?: Partial<Pick<SignedClientIntake, 'signedAt' | 'signaturePngBase64'>>;
  };
};
type SavedClient = { id: string; key: string | null; body: WireOnboarding };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isOptionalText = (value: unknown): value is string | undefined =>
  value === undefined || typeof value === 'string';

const isDraftInput = (value: unknown): value is WireDraftInput => {
  if (!isRecord(value) || typeof value.step !== 'number' || !isRecord(value.data)) return false;
  const { client } = value.data;
  return client === undefined || (isRecord(client) && isOptionalText(client.name));
};

const isOnboarding = (value: unknown): value is WireOnboarding => {
  if (!isRecord(value) || !isOptionalText(value.draftId) || !isRecord(value.client)) return false;
  const { name, phone, intake } = value.client;
  return (
    typeof name === 'string' &&
    isOptionalText(phone) &&
    (intake === undefined ||
      (isRecord(intake) &&
        isOptionalText(intake.signedAt) &&
        isOptionalText(intake.signaturePngBase64)))
  );
};

// Check the fields the fake server reads and keep the full request for storage and assertions.
const readBody = <Body,>(
  json: string,
  check: (value: unknown) => value is Body,
  description: string,
): Body => {
  const body: unknown = JSON.parse(json);
  if (!check(body)) throw new Error(`Expected a ${description} request body`);
  return body;
};

const server = {
  coach: COACH,
  drafts: new Map<string, SavedDraft>(),
  sent: [] as Sent[],
  answer: (
    _request: Sent,
  ):
    | number
    | 'drop'
    | 'lose reply'
    | 'save then 500'
    | 'other 404'
    | 'refuse phone'
    | 'already saved'
    | 'key used'
    | Promise<number | 'refuse phone' | 'lose reply'> => 200,
  replies: new Map<string, SavedDraft>(),
  clients: Array<SavedClient>(),
};

const purgeClientKey = () => {
  const made = server.clients[0];
  if (made === undefined) throw new Error('Expected a client before purging its idempotency key');
  server.clients[0] = { ...made, key: 'purged' };
};

const problem = (status: number) =>
  new Response(JSON.stringify({ status, code: status === 404 ? 'NOT_FOUND' : 'X', title: 'x' }), {
    status,
  });

const abortOf = (signal: AbortSignal | undefined) =>
  new Promise<never>((_resolve, reject) => {
    signal?.addEventListener('abort', () => {
      const reason: unknown = signal.reason;
      reject(
        reason instanceof Error || reason instanceof DOMException
          ? reason
          : new Error('The fake Intake request was aborted', { cause: reason }),
      );
    });
  });

const onboard = async (key: string | null, body: WireOnboarding, signal?: AbortSignal) => {
  const request = { method: 'POST', path: '/v1/clients/onboard', name: body.client.name, key };
  server.sent.push(request);
  const answer = await Promise.race([server.answer(request), abortOf(signal)]);
  if (answer === 'drop') throw new TypeError('Failed to fetch');
  if (answer === 'refuse phone')
    return Response.json(
      {
        status: 422,
        code: 'VALIDATION_FAILED',
        title: 'x',
        errors: [{ pointer: '#/client/phone', detail: 'x' }],
      },
      { status: 422 },
    );
  if (answer === 'already saved')
    return Response.json({ status: 409, code: 'ALREADY_SAVED', title: 'x' }, { status: 409 });
  if (answer === 'key used')
    return Response.json(
      { status: 422, code: 'IDEMPOTENCY_CONFLICT', title: 'x' },
      { status: 422 },
    );
  if (typeof answer === 'number' && answer >= 400) return problem(answer);
  let made = server.clients.find((c) => c.key === key);
  if (made === undefined) {
    const id = body.draftId ?? '';
    if (!server.drafts.has(id))
      return Response.json({ status: 409, code: 'DRAFT_GONE', title: 'x' }, { status: 409 });
    made = { id, key, body };
    server.clients.push(made);
    server.drafts.delete(body.draftId ?? '');
  }
  if (answer === 'lose reply') throw new TypeError('Failed to fetch');
  if (answer === 'save then 500') return problem(500);
  return Response.json({ client: { id: made.id, name: body.client.name } });
};

const fakeFetch = async (
  url: string,
  init: { method?: string; body?: string; headers?: object; signal?: AbortSignal },
) => {
  const path = url.replace(/^https?:\/\/[^/]+/, '');
  const method = init.method ?? 'GET';
  const key = new Headers(Object.entries(init.headers ?? {})).get('idempotency-key');
  if (path === '/v1/clients/onboard')
    return onboard(key, readBody(init.body ?? '', isOnboarding, 'client onboarding'), init.signal);
  const input = init.body === undefined ? null : readBody(init.body, isDraftInput, 'draft');
  const request = { method, path, name: input?.data.client?.name, key };
  if (path.startsWith('/v1/intake-drafts') && method !== 'GET') server.sent.push(request);
  const answer = await Promise.race([server.answer(request), abortOf(init.signal)]);
  if (answer === 'other 404') return new Response('Not found', { status: 404 });
  if (answer === 'drop') throw new TypeError('Failed to fetch');
  if (typeof answer === 'number' && answer >= 400) return problem(answer);
  if (path === '/v1/me') return Response.json(server.coach);
  if (path === '/v1/config/public') return Response.json({ defaultCountry: 'PK' });
  if (path === '/v1/intake-drafts' && input !== null) {
    const replay = key === null ? undefined : server.replies.get(key);
    const made = replay ?? {
      ...draftOf(`d${server.drafts.size + 1}`, input.data.client?.name ?? ''),
      ...input,
    };
    if (replay === undefined) server.drafts.set(made.id, made);
    if (key !== null) server.replies.set(key, made);
    if (answer === 'lose reply') throw new TypeError('Failed to fetch');
    return Response.json(made, { status: 201 });
  }
  const id = path.split('/').at(-1) ?? '';
  if (path.startsWith('/v1/clients/')) {
    const client = server.clients.find((c) => c.id === id);
    return client === undefined
      ? problem(404)
      : Response.json({ client: { id, ...client.body.client } });
  }
  const found = server.drafts.get(id);
  if (found === undefined) return problem(404);
  if (method === 'DELETE') {
    server.drafts.delete(id);
    return new Response(null, { status: 204 });
  }
  if (input !== null) server.drafts.set(id, { ...found, ...input });
  return Response.json(server.drafts.get(id));
};

let shown: Model;
let queryClient: QueryClient;
let failedSaves: ReturnType<typeof createFailedSaves>;
let root: Root | undefined;

const captureModel = (model: Model) => {
  shown = model;
};

const Form = ({ visit }: { visit: Visit }) => {
  const model = intakeScreen.useIntakeScreen(visit);
  useRouteTestModel(model, captureModel);
  return (
    <>
      <output>{model.values.name}</output>
      <IntakeBar m={model} />
    </>
  );
};
const Page = () => {
  const { key, ...visit } = useIntakeVisit();
  return <Form key={key} visit={visit} />;
};
const App = () => {
  const path = useSyncExternalStore(
    (listener) => {
      moved.add(listener);
      return () => moved.delete(listener);
    },
    () => window.location.pathname,
  );
  return (
    <QueryClientProvider client={queryClient}>
      <Activity mode={path === '/clients/new' ? 'visible' : 'hidden'}>
        <Page />
      </Activity>
    </QueryClientProvider>
  );
};

const toasts = () =>
  stayed.mock.calls.map(([toast]) => [toast.kind, toast.message, toast.button.label]);
const NOT_ANSWERED_LINE =
  'The server did not answer, so the draft may not be discarded. Check your connection, then try again.';
const NOT_DISCARDED_LINE = 'The draft was not discarded. Check your connection, then try again.';

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
const visit = async (href: string) => {
  await act(async () => {
    window.history.pushState(null, '', href);
    await Promise.resolve();
  });
  await settle();
};
const type = async (name: string) => {
  await act(async () => {
    shown.edit({ name });
    await Promise.resolve();
  });
};
const leaveField = async () => {
  await act(async () => {
    shown.leaveField();
    await Promise.resolve();
  });
  await settle();
};
const open = async (href: string, strict = false) => {
  window.history.replaceState(null, '', href);
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(
      strict ? (
        <StrictMode>
          <App />
        </StrictMode>
      ) : (
        <App />
      ),
    );
    await Promise.resolve();
  });
  await settle();
};
const address = () => window.location.pathname + window.location.search;
const bar = () => [...document.querySelectorAll('button')].map((b) => [b.textContent, b.disabled]);
const drawn = () => document.querySelector('output')?.textContent;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  Object.assign(server, { coach: COACH, sent: [], clients: [], answer: () => 200 });
  server.drafts.clear();
  server.replies.clear();
  warn.mockClear();
  done.mockClear();
  refused.mockClear();
  stayed.mockClear();
  opened.mockClear();
  clearKeptValues();
  document.cookie = 'gymos_hint=9999999999.9999999999';
  setSessionPresence(true);
  failedSaves = createFailedSaves(opened);
  queryClient = new QueryClient({
    mutationCache: failedSaves.mutationCache,
    defaultOptions: { queries: { staleTime: 15_000, retry: false } },
  });
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  configureApiClient({ baseUrl: '', getAccessToken: () => null });
  for (const how of ['pushState', 'replaceState'] as const) {
    const real = window.history[how].bind(window.history);
    vi.spyOn(window.history, how).mockImplementation((...args) => {
      real(...args);
      for (const listener of moved) listener();
    });
  }
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const holdSaves = () => {
  let answer: (status: number) => void = () => undefined;
  server.answer = (r) =>
    r.method === 'GET'
      ? 200
      : new Promise((resolve) => {
          answer = resolve;
        });
  return async (status: number) => {
    await act(async () => {
      answer(status);
      await Promise.resolve();
    });
    await settle();
  };
};
const offline = (request: Sent) => (request.method === 'GET' ? 200 : 'drop');

describe('one visit of the intake', () => {
  it.each([false, true])(
    'saves, and the next New client starts empty (strict: %s)',
    async (strict) => {
      await open('/clients/new', strict);
      await type('Sara');
      await leaveField();
      expect(address()).toBe('/clients/new?draft=d1');
      expect(shown.saveState).toBe('saved');
      await visit('/clients');
      await visit('/clients/new');
      expect(shown.values.name).toBe('');
      expect(server.sent).toHaveLength(1);
    },
  );

  it('starts a fresh visit when the signed-in coach changes', async () => {
    server.answer = offline;
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    await visit('/clients');
    act(() => queryClient.clear());
    server.coach = { ...COACH, userId: 'coach-2' };
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/me'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    server.sent = [];
    await visit('/clients/new');
    expect(drawn()).toBe('');
    await act(async () => {
      release(200);
      await Promise.resolve();
    });
    await settle();
    expect(shown.values.name).toBe('');
    expect(shown.saveState).toBe('none');
    expect(server.sent).toEqual([]);
  });

  it('starts a fresh visit when the settings refresh with a different coach', async () => {
    server.answer = offline;
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    server.answer = () => 200;
    server.sent = [];
    await act(async () => {
      queryClient.setQueryData(['me'], { ...COACH, userId: 'coach-2' });
      await Promise.resolve();
    });
    await settle();
    expect(shown.values.name).toBe('');
    expect(server.sent).toEqual([]);
  });

  it('keeps an unsaved intake for the same coach signing back in', async () => {
    server.answer = offline;
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    await visit('/clients');
    act(() => queryClient.clear());
    server.answer = () => 200;
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('failed');
    act(() => shown.retrySave());
    await settle();
    expect(shown.saveState).toBe('saved');
  });

  it('New client is empty after a draft that is gone', async () => {
    await open('/clients/new?draft=gone');
    expect(address()).toBe('/clients');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toEqual({
      title: 'This draft is no longer here.',
      detail: 'It was discarded, or it is more than 30 days old.',
    });
    await visit('/clients/new');
    expect(address()).toBe('/clients/new');
    expect(shown.loading).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('New client is empty after a draft that did not load', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.answer = (r) => (r.path.endsWith('/d1') ? 500 : 200);
    await open('/clients/new?draft=d1');
    expect(shown.failed).toBe(true);
    await visit('/clients');
    await visit('/clients/new');
    expect(shown.failed).toBe(false);
    expect(shown.values.name).toBe('');
  });

  it('New client is empty after a draft left while it was loading', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.path.endsWith('/d1')
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await open('/clients/new?draft=d1');
    expect(shown.loading).toBe(true);
    await visit('/clients');
    await act(async () => {
      release(200);
      await Promise.resolve();
    });
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(shown.loading).toBe(false);
  });

  it('tries a failed save again on leaving, then opens the other draft', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.drafts.set('d2', draftOf('d2', 'Omar'));
    await open('/clients/new?draft=d1');
    server.answer = offline;
    await type('Sara A');
    await leaveField();
    expect(shown.saveState).toBe('failed');
    server.answer = () => 200;
    await visit('/clients');
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara A');
    await visit('/clients/new?draft=d2');
    expect(shown.values.name).toBe('Omar');
  });

  it('keeps an intake that still cannot be saved when another draft is opened', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.drafts.set('d2', draftOf('d2', 'Omar'));
    await open('/clients/new?draft=d1');
    server.answer = offline;
    await type('Sara A');
    await leaveField();
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    expect(shown.values.name).toBe('Sara A');
    expect(shown.saveState).toBe('failed');
    expect(address()).toBe('/clients/new?draft=d1');
    server.answer = () => 200;
    act(() => shown.retrySave());
    await settle();
    expect(shown.values.name).toBe('Sara A');
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    expect(shown.values.name).toBe('Omar');
  });

  it('waits for a slow save made on leaving, then opens the other draft', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.drafts.set('d2', draftOf('d2', 'Omar'));
    await open('/clients/new?draft=d1');
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.method === 'PUT'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await type('Sara A');
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    await act(async () => {
      release(200);
      await Promise.resolve();
    });
    await settle();
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara A');
    expect(shown.values.name).toBe('Omar');
    expect(address()).toBe('/clients/new?draft=d2');
  });

  it('goes to Clients with a message when the open draft is gone, and never saves it again', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.drafts.clear();
    await type('Sara A');
    act(() => shown.leaveField());
    await type('Sara B');
    await leaveField();
    expect(address()).toBe('/clients');
    expect(warn).toHaveBeenCalledTimes(1);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(server.sent.map((r) => r.method)).toEqual(['PUT']);
    expect(server.drafts.size).toBe(0);
  });

  it('keeps the form of a coach who comes back to it while its save is on the way', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    act(() => shown.toggleOpen());
    const release = holdSaves();
    await type('Sara Ahmed');
    await visit('/clients');
    await visit('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    await release(200);
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.open).toBe(true);
    expect(shown.saveState).toBe('saved');
    expect(address()).toBe('/clients/new?draft=d1');
  });

  it('New client waits for the last intake to be saved, then opens empty', async () => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    await visit('/clients');
    await visit('/clients/new');
    expect(shown.loading).toBe(true);
    expect(drawn()).toBe('');
    await release(200);
    expect(shown.loading).toBe(false);
    expect(shown.values.name).toBe('');
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara');
  });

  it('New client shows the last intake again when its save fails', async () => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    await visit('/clients');
    await visit('/clients/new');
    await release(500);
    expect(shown.loading).toBe(false);
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('failed');
  });

  it('goes to Clients with a message when a draft it still holds a copy of is gone', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    await visit('/clients');
    server.drafts.clear();
    await queryClient.invalidateQueries({
      queryKey: ['intake-drafts', 'one', 'd1'],
      refetchType: 'none',
    });
    await visit('/clients/new?draft=d1');
    expect(address()).toBe('/clients');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a save that lands after the signed-in coach changed does nothing here', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdSaves();
    await type('Sara Ahmed');
    await visit('/clients');
    act(() => queryClient.clear());
    server.coach = { ...COACH, userId: 'coach-2' };
    await release(200);
    expect(queryClient.getQueryData(['intake-drafts', 'one', 'd1'])).toBeUndefined();
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(address()).toBe('/clients/new');
  });

  it('moves straight from one draft to another, once', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.drafts.set('d2', draftOf('d2', 'Omar'));
    await open('/clients/new?draft=d1');
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    const draws = vi.spyOn(intakeScreen, 'useIntakeScreen');
    await visit('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara');
    expect(draws).toHaveBeenCalled();
    expect(draws.mock.calls.length).toBeLessThan(30);
  });

  it('warns before a reload only while something is not saved', async () => {
    const isStopped = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    await open('/clients/new');
    expect(isStopped()).toBe(false);
    await type('Sara');
    expect(isStopped()).toBe(true);
    setSessionPresence(false);
    expect(isStopped()).toBe(false);
    setSessionPresence(true);
    await leaveField();
    expect(shown.saveState).toBe('saved');
    expect(isStopped()).toBe(false);
    server.answer = offline;
    await type('Sara Ahmed');
    await leaveField();
    expect(shown.saveState).toBe('failed');
    expect(isStopped()).toBe(true);
  });

  it('can save again after a sign-out dropped the saves in the queue', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? new Promise(() => undefined) : 200);
    await type('Sara');
    act(() => shown.leaveField());
    await visit('/clients');
    act(() => queryClient.clear());
    server.answer = () => 200;
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('none');
    await leaveField();
    expect(shown.saveState).toBe('saved');
  });

  it('says so when the save made on leaving finds the draft gone', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.drafts.clear();
    await type('Sara A');
    await visit('/tools');
    expect(address()).toBe('/tools');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(server.drafts.size).toBe(0);
  });

  it.each([
    ['the coach', '/v1/me', 'me'],
    ['the settings', '/v1/config/public', 'config'],
  ])('keeps the form when %s fail to refresh behind it', async (_what, path, key) => {
    await open('/clients/new');
    await type('Sara');
    server.answer = (r) => (r.path === path ? 500 : 200);
    await act(async () => {
      await queryClient.refetchQueries({ queryKey: [key] });
    });
    await settle();
    expect(queryClient.getQueryState([key])?.status).toBe('error');
    expect(shown.failed).toBe(false);
    expect(shown.values.name).toBe('Sara');
  });

  it('keeps what is on screen when a save meets a 404 that is not the API saying the draft is gone', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.answer = (r) => (r.method === 'PUT' ? 'other 404' : 200);
    await type('Sara Ahmed');
    await leaveField();
    expect(address()).toBe('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.saveState).toBe('failed');
    expect(warn).not.toHaveBeenCalled();
  });

  it('a create whose reply was lost makes one draft, then updates it', async () => {
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    expect(shown.saveState).toBe('failed');
    server.answer = () => 200;
    await type('Sara Ahmed');
    await leaveField();
    expect(server.drafts.size).toBe(1);
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara Ahmed');
    expect(server.sent.map((r) => r.method)).toEqual(['POST', 'POST', 'PUT']);
    expect(address()).toBe('/clients/new?draft=d1');
  });

  it('puts the draft in the address even when a later save fails', async () => {
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.method === 'POST'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : r.method === 'PUT'
          ? 'drop'
          : 200;
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    await type('Sara A');
    await leaveField();
    await act(async () => {
      release(200);
      await Promise.resolve();
    });
    await settle();
    expect(shown.saveState).toBe('failed');
    expect(address()).toBe('/clients/new?draft=d1');
  });

  it.each([false, true])(
    'warns before a reload while New client waits for the last save (sent before: %s)',
    async (hasFailedBefore) => {
      const isStopped = () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
      await open('/clients/new');
      await type('Sara');
      if (hasFailedBefore) {
        server.answer = offline;
        await leaveField();
      }
      const release = holdSaves();
      await visit('/clients');
      await visit('/clients/new');
      expect(shown.loading).toBe(true);
      expect(isStopped()).toBe(true);
      await release(200);
      expect(shown.loading).toBe(false);
      expect(isStopped()).toBe(false);
    },
  );

  it('shows Not saved with Try again when the save fails after the coach left', async () => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    await leaveField();
    await visit('/clients');
    await release(500);
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('failed');
    expect(shown.saveAlert).toBe('The draft was not saved. Everything you entered is still here.');
    server.answer = () => 200;
    act(() => shown.retrySave());
    await settle();
    expect(shown.saveState).toBe('saved');
  });

  it('sends the last save once, however often the coach goes in and out while it waits', async () => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    for (let round = 0; round < 3; round += 1) {
      await visit('/clients');
      await visit('/clients/new');
    }
    await release(200);
    expect(server.sent.map((r) => r.method)).toEqual(['POST']);
    expect(shown.values.name).toBe('');
    expect(shown.loading).toBe(false);
  });

  it.each([200, 500])(
    'ends the visit right when the save is answered with %s in the same instant as the leave',
    async (status) => {
      server.drafts.set('d1', draftOf('d1', 'Sara'));
      await open('/clients/new?draft=d1');
      let answer: (status: number) => void = () => undefined;
      server.answer = (r) =>
        r.method === 'PUT' && server.sent.length === 1
          ? new Promise((resolve) => {
              answer = resolve;
            })
          : 200;
      await type('Sara Ahmed');
      await leaveField();
      const landed = new Promise<void>((resolve) => {
        const stop = queryClient.getMutationCache().subscribe((event) => {
          if (event.type !== 'updated' || event.mutation.state.status === 'pending') return;
          stop();
          window.history.pushState(null, '', '/clients');
          resolve();
        });
      });
      await act(async () => {
        answer(status);
        await landed;
      });
      await settle();
      await visit('/clients/new');
      expect(shown.loading).toBe(false);
      expect(shown.values.name).toBe('');
      expect(address()).toBe('/clients/new');
      expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara Ahmed');
    },
  );
});

const press = async (action: () => void) => {
  await act(async () => {
    action();
    await Promise.resolve();
  });
  await settle();
};
const holdOnly = (method: string) => {
  const waiting: ((status: number) => void)[] = [];
  server.answer = (r) =>
    r.method === method ? new Promise((resolve) => waiting.push(resolve)) : 200;
  return (status: number) => press(() => waiting.shift()?.(status));
};
const methods = () => server.sent.map((r) => r.method);
const askToLeave = () => press(() => shown.close());
const keep = () => press(() => shown.leaving.keep());
const discard = () => press(() => shown.leaving.discard());

describe('the close question (design 5.18)', () => {
  it('leaves at once with nothing entered', async () => {
    await open('/clients/new');
    expect(gdDockHeld(() => undefined)).toBe(false);
    await askToLeave();
    expect(address()).toBe('/clients');
    expect(server.sent).toEqual([]);
  });

  it('asks on Close, and staying keeps the form', async () => {
    await open('/clients/new');
    await type('Sara');
    await askToLeave();
    expect(shown.leaving.isAsking).toBe(true);
    expect(address()).toBe('/clients/new');
    await press(() => shown.leaving.stay());
    expect(shown.leaving.isAsking).toBe(false);
    expect(shown.values.name).toBe('Sara');
  });

  it('goes back to the form while Keep waits, and the save landing moves nothing', async () => {
    await open('/clients/new');
    const release = holdOnly('POST');
    await type('Sara');
    await askToLeave();
    await keep();
    await press(() => shown.leaving.stay());
    expect(shown.leaving.isAsking).toBe(false);
    await release(200);
    expect(address()).toBe('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('saved');
    expect(done).not.toHaveBeenCalled();
    await askToLeave();
    expect(shown.leaving.busy).toBe(null);
    await keep();
    expect(address()).toBe('/clients');
  });

  it('keeps the question open while Discard waits, and leaves once it is gone (O478)', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdOnly('DELETE');
    await askToLeave();
    await discard();
    await press(() => shown.leaving.stay());
    expect(shown.leaving.isAsking).toBe(true);
    expect(shown.leaving.busy).toBe('discard');
    await keep();
    await release(200);
    expect(methods()).toEqual(['DELETE']);
    expect(server.drafts.size).toBe(0);
    expect(done.mock.calls).toEqual([['Draft discarded']]);
    expect(address()).toBe('/clients');
  });

  it('gives the form back when a Discard fails, and saves again (O478)', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdOnly('DELETE');
    await askToLeave();
    await discard();
    await release(429);
    expect(shown.leaving.failure).toMatchObject({ act: 'discard', words: NOT_DISCARDED_LINE });
    expect(refused).not.toHaveBeenCalled();
    await press(() => shown.leaving.stay());
    server.answer = () => 200;
    await type('Sara Ahmed');
    await leaveField();
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara Ahmed');
    expect(shown.saveState).toBe('saved');
  });

  it.each([
    ['keep', keep],
    ['discard', discard],
  ])('leaves in place of the intake in history after %s', async (_how, answer) => {
    await open('/clients/new');
    await type('Sara');
    await askToLeave();
    const entries = window.history.length;
    await answer();
    expect(address()).toBe('/clients');
    expect(window.history.length).toBe(entries);
  });

  it.each([
    ['keep', keep],
    ['discard', discard],
  ])('goes on to the pressed screen after %s, not to Clients (O475)', async (_how, answer) => {
    await open('/clients/new');
    await type('Sara');
    const go = vi.fn();
    await press(() => {
      gdDockHeld(go);
    });
    await answer();
    expect(go.mock.calls).toEqual([['replace']]);
    expect(address()).not.toBe('/clients');
  });

  it('does not discard once the signed-in coach has changed', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdOnly('PUT');
    await type('Sara Ahmed');
    await leaveField();
    await askToLeave();
    await discard();
    act(() => {
      queryClient.setQueryData(['me'], { ...COACH, userId: 'coach-2' });
    });
    await release(200);
    expect(methods()).toEqual(['PUT']);
    expect(server.drafts.size).toBe(1);
  });

  it.each([
    ['Sara Ahmed', 'Sara Ahmed'],
    ['', 'This intake'],
  ])('says why another draft did not open over unsaved work (%j)', async (name, called) => {
    server.drafts.set('d9', draftOf('d9', 'Omar'));
    await open('/clients/new');
    server.answer = offline;
    await type('x');
    await type(name);
    if (name === '') act(() => shown.edit({ sex: 'F' }));
    await visit('/clients');
    expect(warn).not.toHaveBeenCalled();
    await visit('/clients/new?draft=d9');
    const said = `${called} is not saved yet. Press Try again, then open the other draft.`;
    expect(warn.mock.calls).toEqual([[said, undefined, 8_000]]);
    expect(address()).toBe('/clients/new');
  });

  it('does not stop the page load of a sign-out while something is not saved', async () => {
    const isStopped = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    expect(isStopped()).toBe(true);
    act(() => deviceSignOutDeps(() => undefined).clearLocal());
    expect(isStopped()).toBe(false);
  });

  it('asks before a dock or sidebar press', async () => {
    await open('/clients/new');
    await type('Sara');
    let isHeld = false;
    await press(() => {
      isHeld = gdDockHeld(() => undefined);
    });
    expect(isHeld).toBe(true);
    expect(shown.leaving.isAsking).toBe(true);
    await keep();
    expect(done.mock.calls).toEqual([['Draft kept']]);
  });

  it.each([false, true])(
    'keeps: says so once it is saved, then goes to Clients (strict: %s)',
    async (strict) => {
      await open('/clients/new', strict);
      const release = holdOnly('POST');
      await type('Sara');
      await askToLeave();
      await keep();
      expect(shown.leaving.isAsking).toBe(true);
      expect(address()).toBe('/clients/new');
      expect(done).not.toHaveBeenCalled();
      await release(200);
      expect(address()).toBe('/clients');
      expect(done.mock.calls).toEqual([['Draft kept']]);
      expect(methods()).toEqual(['POST']);
      await visit('/clients/new');
      expect(shown.values.name).toBe('');
      expect(shown.loading).toBe(false);
    },
  );

  it('stays on the form with Not saved when the draft cannot be kept', async () => {
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    await askToLeave();
    expect(shown.saveState).toBe('failed');
    await keep();
    expect(address()).toBe('/clients/new');
    expect(shown.leaving.isAsking).toBe(true);
    expect(shown.leaving.failure?.act).toBe('keep');
    await press(() => shown.leaving.stay());
    expect(shown.saveState).toBe('failed');
    expect(shown.saveAlert).toBe('The draft was not saved. Everything you entered is still here.');
    expect(done).not.toHaveBeenCalled();
    server.answer = () => 200;
    await askToLeave();
    await keep();
    expect(address()).toBe('/clients');
    expect(server.drafts.size).toBe(1);
  });

  it('says the draft is gone, not kept, when keeping finds it gone', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.drafts.clear();
    await type('Sara Ahmed');
    await askToLeave();
    await keep();
    expect(address()).toBe('/clients');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
  });

  it('discards an intake that was never saved without sending anything', async () => {
    await open('/clients/new');
    await type('Sara');
    await askToLeave();
    await discard();
    expect(address()).toBe('/clients');
    expect(done.mock.calls).toEqual([['Draft discarded']]);
    expect(server.sent).toEqual([]);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
  });

  it('discards a saved draft with changes on screen, and leaving does not save them', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    await type('Sara Ahmed');
    await askToLeave();
    await discard();
    expect(address()).toBe('/clients');
    expect(methods()).toEqual(['DELETE']);
    expect(server.drafts.size).toBe(0);
  });

  it('discards with the first save in flight: the draft it makes is removed', async () => {
    await open('/clients/new');
    const release = holdOnly('POST');
    await type('Sara');
    await leaveField();
    await askToLeave();
    await discard();
    expect(methods()).toEqual(['POST']);
    await release(200);
    expect(methods()).toEqual(['POST', 'DELETE']);
    expect(server.drafts.size).toBe(0);
    expect(address()).toBe('/clients');
  });

  it('discards with one save in flight and one queued: the queued one is never sent', async () => {
    await open('/clients/new');
    const release = holdOnly('POST');
    await type('Sara');
    await leaveField();
    await type('Sara Ahmed');
    await leaveField();
    await askToLeave();
    await discard();
    await release(200);
    expect(methods()).toEqual(['POST', 'DELETE']);
    expect(server.drafts.size).toBe(0);
    expect(address()).toBe('/clients');
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(shown.saveState).toBe('none');
  });

  it('removes a draft whose first reply was lost', async () => {
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await open('/clients/new');
    await type('Sara');
    await leaveField();
    expect(server.drafts.size).toBe(1);
    server.answer = () => 200;
    await askToLeave();
    await discard();
    expect(server.drafts.size).toBe(0);
    expect(address()).toBe('/clients');
  });

  it.each([
    ['the server refused it', 429, true],
    ['the browser was offline', 'drop', false],
  ] as const)(
    'stays and says so when the draft was not discarded: %s',
    async (_why, reply, online) => {
      server.drafts.set('d1', draftOf('d1', 'Sara'));
      await open('/clients/new?draft=d1');
      server.answer = (r) => (r.method === 'DELETE' ? reply : 200);
      await askToLeave();
      onlineManager.setOnline(online);
      await discard();
      onlineManager.setOnline(true);
      expect(shown.leaving.failure).toMatchObject({ words: NOT_DISCARDED_LINE, isUnsure: false });
      expect(refused).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['the connection dropped', 'drop'],
    ['a 502', 502],
    ['a 504', 504],
  ] as const)('warns when a Discard got no answer, then saves again: %s', async (_why, reply) => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.answer = (r) => (r.method === 'DELETE' ? reply : 200);
    await askToLeave();
    await discard();
    expect(address()).toBe('/clients/new?draft=d1');
    expect(refused).not.toHaveBeenCalled();
    expect(shown.leaving.failure).toMatchObject({ words: NOT_ANSWERED_LINE, isUnsure: true });
    expect(warn).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    expect(shown.leaving.isAsking).toBe(true);
    await press(() => shown.leaving.stay());
    await type('Sara Ahmed');
    await leaveField();
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara Ahmed');
  });

  it('saves a cleared form after a Discard that failed', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.answer = (r) => (r.method === 'DELETE' ? 500 : 200);
    await askToLeave();
    await discard();
    await type('');
    await leaveField();
    expect(server.drafts.get('d1')?.data.client?.name ?? '').toBe('');
    expect(shown.saveState).toBe('saved');
  });

  it('shows Not saved with a Try again that works after a Discard that failed', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    server.drafts.set('d2', draftOf('d2', 'Omar'));
    await open('/clients/new?draft=d1');
    server.answer = (r) => (r.method === 'DELETE' || r.method === 'PUT' ? 500 : 200);
    await askToLeave();
    await discard();
    expect(shown.saveState).toBe('failed');
    expect(shown.saveAlert).toBe('');
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(shown.values.name).toBe('Sara');
    expect(shown.saveState).toBe('failed');
    server.answer = () => 200;
    act(() => shown.retrySave());
    await settle();
    expect(shown.saveState).toBe('saved');
    await visit('/clients');
    await visit('/clients/new?draft=d2');
    expect(shown.values.name).toBe('Omar');
  });

  it('counts a draft that is already gone as discarded', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.drafts.clear();
    await askToLeave();
    await discard();
    expect(address()).toBe('/clients');
    expect(done.mock.calls).toEqual([['Draft discarded']]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('does not save again when the page is left while the discard is on its way', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdOnly('DELETE');
    await type('Sara Ahmed');
    await askToLeave();
    await discard();
    await visit('/tools');
    await release(200);
    expect(methods()).toEqual(['DELETE']);
    expect(server.drafts.size).toBe(0);
    expect(address()).toBe('/tools');
  });
});

describe("the close question on the browser's Back (O448)", () => {
  const traverse = async (navigationType: string, cancelable: boolean) => {
    const event = Object.assign(new Event('navigate', { cancelable }), {
      navigationType,
      destination: { key: 'entry-1' },
    });
    await press(() => {
      navigation.dispatchEvent(event);
    });
    return event.defaultPrevented;
  };
  let navigation: EventTarget;
  let traverseTo: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    traverseTo = vi.fn();
    navigation = Object.assign(new EventTarget(), { traverseTo });
    vi.stubGlobal('navigation', navigation);
  });

  it('asks when something is entered, and only for a Back or Forward it may hold', async () => {
    await open('/clients/new');
    expect(await traverse('traverse', true)).toBe(false);
    await type('Sara');
    expect(await traverse('push', true)).toBe(false);
    expect(await traverse('traverse', false)).toBe(false);
    expect(shown.leaving.isAsking).toBe(false);
    expect(await traverse('traverse', true)).toBe(true);
    expect(shown.leaving.isAsking).toBe(true);
  });

  it.each([
    ['keep', keep],
    ['discard', discard],
  ])('goes back after %s, and does not ask again for that move (O475)', async (_how, answer) => {
    await open('/clients/new');
    await type('Sara');
    await traverse('traverse', true);
    await answer();
    expect(traverseTo.mock.calls).toEqual([['entry-1', { info: 'intake-leave' }]]);
    expect(address()).toBe('/clients/new');
    const own = Object.assign(new Event('navigate', { cancelable: true }), {
      navigationType: 'traverse',
      destination: { key: 'entry-1' },
      info: 'intake-leave',
    });
    act(() => {
      navigation.dispatchEvent(own);
    });
    expect(own.defaultPrevented).toBe(false);
  });

  it('asks again for an unsaved intake the coach comes back to', async () => {
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await visit('/clients');
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara');
    await press(() => {
      gdDockHeld(() => undefined);
    });
    expect(shown.leaving.isAsking).toBe(true);
  });

  it('stops asking once the intake is left', async () => {
    await open('/clients/new');
    await type('Sara');
    await visit('/clients');
    expect(await traverse('traverse', true)).toBe(false);
  });
});

describe('a draft request that gets no answer (O477)', () => {
  const hang = () => new Promise<number>(() => undefined);
  const stall = (method: string) => {
    server.answer = (r) => (r.method === method ? hang() : 200);
  };
  const wait = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
    await settle();
  };
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      const timedOut = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
      setTimeout(() => controller.abort(timedOut), ms);
      return controller.signal;
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows Not saved after 30 seconds, keeps the typing, and Retry saves it', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    stall('PUT');
    await type('Sara Ahmed');
    await leaveField();
    await wait(29_000);
    expect(shown.saveState).toBe('saving');
    await wait(1_000);
    expect(shown.saveState).toBe('failed');
    expect(shown.values.name).toBe('Sara Ahmed');
    server.answer = () => 200;
    await press(() => shown.retrySave());
    expect(shown.saveState).toBe('saved');
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara Ahmed');
  });

  it('retries a first save that got no answer with the same key', async () => {
    await open('/clients/new');
    stall('POST');
    await type('Sara');
    await leaveField();
    await wait(30_000);
    expect(shown.saveState).toBe('failed');
    server.answer = () => 200;
    await press(() => shown.retrySave());
    expect(shown.saveState).toBe('saved');
    const keys = server.sent.filter((r) => r.method === 'POST').map((r) => r.key);
    expect(keys).toHaveLength(2);
    expect(keys[1]).toBe(keys[0]);
    expect(server.drafts.size).toBe(1);
  });

  it('gives up on a Discard, says it may not have happened, and lets the coach leave', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    stall('DELETE');
    await askToLeave();
    await discard();
    await wait(30_000);
    expect(refused).not.toHaveBeenCalled();
    expect(shown.leaving.failure).toMatchObject({ words: NOT_ANSWERED_LINE, isUnsure: true });
    expect(warn).not.toHaveBeenCalled();
    expect(shown.leaving.isAsking).toBe(true);
    expect(methods()).toEqual(['DELETE']);
    server.answer = () => 200;
    await askToLeave();
    expect(shown.leaving.busy).toBe(null);
    await keep();
    expect(address()).toBe('/clients');
    expect(methods()).toEqual(['DELETE', 'PUT']);
    expect(done.mock.calls).toEqual([['Draft kept']]);
  });

  it('never says Draft kept about a draft whose Discard reached the server unanswered', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    stall('DELETE');
    await askToLeave();
    await discard();
    server.drafts.clear();
    await wait(30_000);
    server.answer = () => 200;
    await askToLeave();
    await keep();
    expect(methods()).toEqual(['DELETE', 'PUT']);
    expect(done).not.toHaveBeenCalled();
    expect(warn.mock.calls.map((c: unknown[]) => c[0])).toMatchObject([
      { title: 'This draft is no longer here.' },
    ]);
    expect(address()).toBe('/clients');
  });

  it('counts the 30 seconds from when each save was asked for, not from its turn', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    stall('PUT');
    for (const name of ['Sara A', 'Sara Ah', 'Sara Ahmed']) {
      await type(name);
      await leaveField();
    }
    await askToLeave();
    act(() => shown.leaving.keep());
    await wait(30_000);
    expect(shown.saveState).toBe('failed');
    expect(shown.leaving.isAsking).toBe(true);
    expect(shown.values.name).toBe('Sara Ahmed');
  });

  it('gives a Discard behind a stalled first save the same 30 seconds', async () => {
    await open('/clients/new');
    stall('POST');
    await type('Sara');
    await leaveField();
    await askToLeave();
    await discard();
    await wait(30_000);
    expect(shown.leaving.failure).toMatchObject({ act: 'discard', words: NOT_ANSWERED_LINE });
    expect(shown.leaving.isAsking).toBe(true);
  });

  it('does not bring back a draft whose Discard reached the server but got no answer', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    stall('DELETE');
    await askToLeave();
    await discard();
    server.drafts.clear();
    await wait(30_000);
    server.answer = () => 200;
    await type('Sara Ahmed');
    await leaveField();
    expect(server.drafts.size).toBe(0);
    expect(methods()).toEqual(['DELETE', 'PUT']);
    expect(address()).toBe('/clients');
    expect(warn.mock.calls.map((c: unknown[]) => c[0])).toMatchObject([
      { title: 'This draft is no longer here.' },
    ]);
  });

  it('stops loading a draft after 30 seconds, once, and can try again', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    queryClient = new QueryClient({
      defaultOptions: { queries: { staleTime: 15_000, retry: shouldRetryQuery } },
    });
    let loads = 0;
    server.answer = (r) => {
      if (r.path !== '/v1/intake-drafts/d1') return 200;
      loads += 1;
      return hang();
    };
    await open('/clients/new?draft=d1');
    await wait(30_000);
    expect(shown.failed).toBe(true);
    expect(loads).toBe(1);
    server.answer = () => 200;
    await press(() => shown.retry());
    expect(shown.values.name).toBe('Sara');
  });
});

describe('create (design 5.14, section 6, 7.16)', () => {
  const PNG = 'cG5n'.repeat(12);
  const ANSWERS = {
    name: 'Sara Ahmed',
    sex: 'F',
    dob: '1994-03-12',
    phone: '0300 5550142',
    heightCm: '165',
    weight: '78',
    activity: '1.375',
    goal: 'LOSE',
    targetWeight: '68',
  } as const;
  const press = async (action: () => void) => {
    await act(async () => {
      action();
      await Promise.resolve();
    });
    await settle();
  };
  const arrive = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
  const filled = async () => {
    await open('/clients/new');
    await press(() => shown.edit(ANSWERS));
    for (let step = 1; step < 5; step += 1) await press(() => shown.next());
    expect(shown.step).toBe(5);
    await press(() => shown.signPad(PNG));
    server.sent = [];
  };
  const onlyCreate = (answer: ReturnType<typeof server.answer>) => (r: Sent) =>
    r.path === '/v1/clients/onboard' ? answer : 200;
  const holdCreate = () => {
    let answer: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve) => {
            answer = resolve;
          })
        : 200;
    return (status: number) => press(() => answer(status));
  };
  const paths = () => server.sent.map((r) => `${r.method} ${r.path}`);
  const NOT_CREATED = {
    title: "The client wasn't created.",
    line: 'Something went wrong. Everything you entered is still here.',
  };
  const SIGN_AGAIN = 'The answers changed. Please sign again.';
  const SAVE_AND_CREATE = ['PUT /v1/intake-drafts/d1', 'POST /v1/clients/onboard'];

  it('makes the client, finishes the draft, then shows the client page and starts afresh', async () => {
    await filled();
    await press(() => shown.next());
    expect(shown.creation.phase).toBe('success');
    expect(address()).toBe('/clients/new?draft=d1');
    await arrive();
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(paths()).toEqual(SAVE_AND_CREATE);
    expect(server.clients).toHaveLength(1);
    expect(server.clients[0]?.body.draftId).toBe('d1');
    expect(server.clients[0]?.body.client.intake?.signaturePngBase64).toBe(PNG);
    expect(server.drafts.size).toBe(0);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(shown.creation.isSigned).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(server.sent).toHaveLength(2);
  });

  it('turns Back off while it waits, and on again after a failure (O537)', async () => {
    await filled();
    const answer = holdCreate();
    expect(bar()).toEqual([
      ['Back', false],
      ['Create client', false],
    ]);
    await press(() => shown.next());
    expect(bar()).toEqual([
      ['Back', true],
      ['Create client', false],
    ]);
    await answer(500);
    expect(bar()).toEqual([
      ['Back', false],
      ['Try again', false],
    ]);
  });

  it('needs the signature, on the pad, and sends nothing without it', async () => {
    await filled();
    await press(() => shown.signPad(null));
    await press(() => shown.next());
    expect(shown.errors).toEqual({ signature: "The client's signature is needed" });
    expect(shown.alert).toBe("The client's signature is needed.");
    expect(server.sent).toEqual([]);
    await press(() => shown.signPad(PNG));
    expect(shown.errors).toEqual({});
  });

  it('checks every step first and goes to the first bad one', async () => {
    await filled();
    await press(() => shown.goTo(2));
    await press(() => shown.edit({ weight: '' }));
    await press(() => shown.goTo(5));
    server.sent = [];
    await press(() => shown.next());
    expect(shown.step).toBe(2);
    expect(shown.back).toBe(true);
    expect(shown.errors.weight).toBe('Enter a weight between 20 and 400 kg');
    expect(shown.creation.summary?.title).toBe("The client wasn't created: 1 problem here");
    expect(paths()).not.toContain('POST /v1/clients/onboard');
  });

  it.each([
    ['height', 2, { heightCm: '210' }],
    ['date of birth', 1, { dob: '1994-03-12' }],
  ] as const)(
    'opens Goal before the review when a new %s makes the target too low',
    async (_, step, change) => {
      await filled();
      if (step === 1) {
        await press(() => shown.edit({ dob: '2010-03-12', targetWeight: '40' }));
        await press(() => shown.signPad(PNG));
      }
      await press(() => shown.editStep(step));
      await press(() => shown.edit(change));
      await press(() => shown.next());
      expect(shown.step).toBe(3);
      expect(shown.back).toBe(true);
      expect(shown.errors.targetWeight).toContain('Less is dangerously low for this height.');
      expect(shown.alert).toContain('Less is dangerously low for this height.');
      expect(shown.creation.summary).toBeNull();
      await press(() => shown.edit({ targetWeight: '75' }, ['targetWeight']));
      await press(() => shown.next());
      expect(shown.step).toBe(5);
      expect(shown.back).toBe(false);
    },
  );

  it('makes one client however often it is pressed', async () => {
    await filled();
    const answer = holdCreate();
    act(() => {
      shown.next();
      shown.next();
    });
    await settle();
    await press(() => shown.next());
    await answer(200);
    await press(() => shown.next());
    await arrive();
    expect(paths()).toEqual(SAVE_AND_CREATE);
    expect(server.clients).toHaveLength(1);
  });

  it('changes nothing and saves nothing while it waits', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    await press(() => shown.choose({ name: 'Other' }));
    await press(() => shown.leaveField());
    await press(() => shown.goTo(1));
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.step).toBe(5);
    expect(paths()).toEqual(SAVE_AND_CREATE);
    await answer(200);
    await arrive();
    expect(server.drafts.size).toBe(0);
  });

  it('tries again with the same key and body, so a lost reply makes one client', async () => {
    await filled();
    server.answer = onlyCreate('lose reply');
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual({
      title: "The server didn't answer.",
      line: 'Sara Ahmed may already be added. Press Try again to check. Everything you entered is still here.',
    });
    expect(shown.creation.isSigned).toBe(true);
    server.answer = () => 200;
    await press(() => shown.next());
    await arrive();
    expect(paths()).toEqual([...SAVE_AND_CREATE, 'POST /v1/clients/onboard']);
    expect(server.sent[2]?.key).toBe(server.sent[1]?.key);
    expect(server.clients).toHaveLength(1);
    expect(address()).toBe('/clients/d1');
  });

  const MAY_BE_ADDED = {
    title: "The server didn't answer.",
    line: 'Sara Ahmed may already be added. Press Try again to check. Everything you entered is still here.',
  };

  const AFTER_SERVER_ERROR = { ...MAY_BE_ADDED, title: 'Something went wrong on the server.' };

  it('says the client may be added when the server saves it and then fails, and Try again finds it', async () => {
    await filled();
    server.answer = onlyCreate('save then 500');
    await press(() => shown.next());
    expect(server.clients).toHaveLength(1);
    expect(shown.creation.failure).toEqual(AFTER_SERVER_ERROR);
    server.answer = () => 200;
    await press(() => shown.next());
    await arrive();
    expect(address()).toBe('/clients/d1');
    expect(server.clients).toHaveLength(1);
  });

  it.each([
    ['lose reply', 500, AFTER_SERVER_ERROR],
    ['lose reply', 429, MAY_BE_ADDED],
    ['lose reply', 403, MAY_BE_ADDED],
    ['lose reply', 404, MAY_BE_ADDED],
    ['save then 500', 429, AFTER_SERVER_ERROR],
    ['save then 500', 403, AFTER_SERVER_ERROR],
  ] as const)(
    'still says the client may be added when the try after "%s" gets a %i',
    async (first, second, said) => {
      await filled();
      server.answer = onlyCreate(first);
      await press(() => shown.next());
      server.answer = onlyCreate(second);
      await press(() => shown.next());
      expect(shown.creation.failure).toEqual(said);
      server.answer = () => 200;
      await press(() => shown.next());
      await arrive();
      expect(address()).toBe('/clients/d1');
      expect(server.clients).toHaveLength(1);
    },
  );

  it('makes the client with a new key once a refusal after a dropped create goes away', async () => {
    await filled();
    server.answer = onlyCreate('drop');
    await press(() => shown.next());
    server.answer = onlyCreate(404);
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual(MAY_BE_ADDED);
    const refused = server.sent.at(-1)?.key;
    server.answer = (r) => (r.path === '/v1/clients/onboard' && r.key === refused ? 404 : 200);
    await press(() => shown.next());
    await arrive();
    expect(address()).toBe('/clients/d1');
    expect(server.clients).toHaveLength(1);
  });

  it('opens the one client a lost reply made when its key only gets a stored refusal', async () => {
    await lostCreate();
    server.answer = onlyCreate(404);
    await press(() => shown.next());
    const refused = server.sent.at(-1)?.key;
    server.answer = (r) => (r.path === '/v1/clients/onboard' && r.key === refused ? 404 : 200);
    await press(() => shown.next());
    await arrive();
    expect(address()).toBe('/clients/d1');
    expect(server.clients).toHaveLength(1);
  });

  it('opens the client when the server says it was already saved', async () => {
    await lostCreate();
    server.answer = onlyCreate('already saved');
    await press(() => shown.next());
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(server.clients).toHaveLength(1);
  });

  it('says the client may be added when it was already saved but cannot be asked for', async () => {
    await filled();
    server.answer = (r) =>
      r.path === '/v1/clients/onboard' ? 'already saved' : r.path === '/v1/clients/d1' ? 500 : 200;
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual(AFTER_SERVER_ERROR);
  });

  it('says the client may be added when its key was used before, then finds it with a new key', async () => {
    await lostCreate();
    server.answer = onlyCreate('key used');
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual(AFTER_SERVER_ERROR);
    server.answer = () => 200;
    await press(() => shown.next());
    const creates = server.sent.filter((r) => r.path === '/v1/clients/onboard');
    expect(creates[2]?.key).not.toBe(creates[1]?.key);
    expect(address()).toBe('/clients/d1');
    expect(server.clients).toHaveLength(1);
  });

  it('says the client was not created when the only try was turned away before it ran', async () => {
    await filled();
    server.answer = onlyCreate(429);
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual(NOT_CREATED);
  });

  it('uses a new key once the answers change after a drop that made nothing', async () => {
    await filled();
    server.answer = onlyCreate('drop');
    await press(() => shown.next());
    server.answer = () => 200;
    await press(() => shown.editStep(1));
    await press(() => shown.edit({ name: 'Sara A' }));
    await press(() => shown.next());
    await press(() => shown.signPad(PNG));
    await press(() => shown.next());
    await arrive();
    const creates = server.sent.filter((r) => r.path === '/v1/clients/onboard');
    expect(creates.map((r) => r.name)).toEqual(['Sara Ahmed', 'Sara A']);
    expect(creates[1]?.key).not.toBe(creates[0]?.key);
    expect(server.clients).toHaveLength(1);
  });

  const lostCreate = async () => {
    await filled();
    server.answer = onlyCreate('lose reply');
    await press(() => shown.next());
    server.answer = () => 200;
  };
  const warned = () => warn.mock.calls.map((c: unknown[]) => c[0]);
  const CHECK_THEM = 'Sara Ahmed was already added. Check their answers.';
  const MAY_BE = {
    title: 'Sara Ahmed may already be added.',
    detail: 'Check Clients before you start again.',
  };

  it('opens the client a lost reply made, and asks to check their answers (O492, O522)', async () => {
    await lostCreate();
    server.answer = offline;
    await press(() => shown.editStep(1));
    await press(() => shown.edit({ name: 'Sara A' }));
    server.answer = () => 200;
    await press(() => shown.leaveField());
    expect(address()).toBe('/clients/d1');
    expect(warned()).toEqual([CHECK_THEM]);
    expect(done).not.toHaveBeenCalled();
    expect(server.clients).toHaveLength(1);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
  });

  it('opens the client a lost reply made as if it had just worked when nothing changed (O492)', async () => {
    await lostCreate();
    await press(() => shown.editStep(1));
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('opens the client when the same request is refused because its draft is used (O492)', async () => {
    await lostCreate();
    purgeClientKey();
    await press(() => shown.next());
    expect(paths()).toEqual([...SAVE_AND_CREATE, 'POST /v1/clients/onboard']);
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(server.clients).toHaveLength(1);
  });

  it('keeps the form and can try again when it cannot ask for the client (O492)', async () => {
    for (const answer of ['drop', 500] as const) {
      await lostCreate();
      purgeClientKey();
      server.answer = (r) => (r.path === '/v1/clients/d1' ? answer : 200);
      await press(() => shown.next());
      expect(address()).toBe('/clients/new?draft=d1');
      expect(shown.creation.failure).not.toBeNull();
      expect(shown.values.name).toBe('Sara Ahmed');
      await press(() => shown.leaveField());
      server.answer = () => 200;
      await press(() => shown.next());
      expect(address()).toBe('/clients/d1');
      expect(warn).not.toHaveBeenCalled();
      act(() => root?.unmount());
      server.clients = [];
    }
  });

  it('keeps an edited form with Try again when it cannot ask for the client (O492)', async () => {
    await lostCreate();
    server.answer = (r) => (r.path === '/v1/clients/d1' ? 'drop' : 200);
    await press(() => shown.editStep(1));
    expect(address()).toBe('/clients/new?draft=d1');
    expect(shown.saveState).toBe('failed');
    server.answer = () => 200;
    await press(() => shown.retrySave());
    expect(address()).toBe('/clients/d1');
  });

  it('says the client may be added when the draft is gone and no client has its id', async () => {
    await lostCreate();
    server.clients = [];
    await press(() => shown.editStep(1));
    expect(address()).toBe('/clients');
    expect(warned()).toEqual([MAY_BE]);
  });

  it('never makes a second client from a draft another tab has finished', async () => {
    await filled();
    const body = { client: { name: 'Sara Ahmed' } };
    server.clients = [{ id: 'd1', key: 'other tab', body }];
    server.drafts.clear();
    await press(() => shown.next());
    expect(paths()).toEqual(['PUT /v1/intake-drafts/d1']);
    expect(address()).toBe('/clients/d1');
    expect(warned()).toEqual([CHECK_THEM]);
  });

  const FROM_CLIENT = 'Sara Ahmed was already added.';
  const otherTab = (name: string, signedAt = '2026-12-20T09:00:00.000Z') => {
    const body = { client: { name, intake: { signedAt } } };
    server.clients = [{ id: 'd1', key: 'other tab', body }];
    server.drafts.clear();
  };

  it('opens the client, not a discarded draft, on a reload after a lost reply', async () => {
    await lostCreate();
    act(() => root?.unmount());
    queryClient.clear();
    await open('/clients/new?draft=d1');
    expect(address()).toBe('/clients/d1');
    expect(warned()).toEqual([]);
    expect(done.mock.calls).toEqual([[FROM_CLIENT]]);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
  });

  it('cannot load, and can try again, when it cannot ask for the client of a missing draft', async () => {
    otherTab('Sara Ahmed');
    server.answer = (r) => (r.path === '/v1/clients/d1' ? 500 : 200);
    await open('/clients/new?draft=d1');
    expect(address()).toBe('/clients/new?draft=d1');
    expect(shown.failed).toBe(true);
    expect(shown.loading).toBe(false);
    expect(shown.failure).toEqual({
      title: 'Could not load this draft',
      line: 'Check your connection, then try again.',
    });
    expect(warned()).toEqual([]);
    server.answer = () => 200;
    await press(() => shown.retry());
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([[FROM_CLIENT]]);
  });

  it.each(['autosave', 'discard'] as const)(
    'opens the client another tab made from the open draft, on %s',
    async (how) => {
      server.drafts.set('d1', draftOf('d1', 'Sara'));
      await open('/clients/new?draft=d1');
      otherTab('Sara Ahmed');
      await type('Sara B');
      if (how === 'autosave') await leaveField();
      else {
        await press(() => shown.close());
        await press(() => shown.leaving.discard());
      }
      expect(address()).toBe('/clients/d1');
      expect(warned()).toEqual([CHECK_THEM]);
      expect(done).not.toHaveBeenCalled();
    },
  );

  it("never calls another tab's client its own after a create that never arrived", async () => {
    await filled();
    server.answer = onlyCreate('drop');
    await press(() => shown.next());
    server.answer = () => 200;
    otherTab('Never Reached Other');
    await press(() => shown.next());
    expect(address()).toBe('/clients/d1');
    expect(done).not.toHaveBeenCalled();
    expect(warned()).toEqual(['Never Reached Other was already added. Check their answers.']);
  });

  it('names the client at once for a coach who left before the reply was lost', async () => {
    await filled();
    let reply: () => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve) => {
            reply = () => resolve('lose reply');
          })
        : 200;
    await press(() => shown.next());
    await visit('/clients');
    await press(() => reply());
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(refused).not.toHaveBeenCalled();
    expect(address()).toBe('/clients');
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
  });

  it('never says the client was not created when nobody answers a coach who left', async () => {
    await filled();
    let reply: () => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve) => {
            reply = () => resolve('lose reply');
          })
        : 200;
    await press(() => shown.next());
    await visit('/clients');
    server.answer = offline;
    await press(() => reply());
    expect(refused).not.toHaveBeenCalled();
    expect(toasts()).toEqual([['warning', MAY_BE, 'Open New client']]);
    server.answer = () => 200;
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.creation.isSigned).toBe(true);
    await press(() => shown.next());
    await arrive();
    expect(server.clients).toHaveLength(1);
    expect(address()).toBe('/clients/d1');
  });

  const startNew = async () => {
    act(() => askForNewIntake());
    await visit('/clients/new');
  };
  const createThenLeave = async (reply: 'lose reply' | 'drop', then: typeof server.answer) => {
    await filled();
    let release: () => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve, reject) => {
            release = () =>
              reply === 'drop' ? reject(new TypeError('Failed to fetch')) : resolve(reply);
          })
        : 200;
    await press(() => shown.next());
    await visit('/clients');
    server.answer = then;
    return () => press(() => release());
  };
  const expectEmpty = () => {
    expect(address()).toBe('/clients/new');
    expect(shown.values.name).toBe('');
    expect(shown.step).toBe(1);
    expect(shown.creation.isSigned).toBe(false);
    expect(shown.creation.failure).toBeNull();
  };

  it('starts empty after a create that dropped, and Continue brings its answers back', async () => {
    const release = await createThenLeave('drop', () => 200);
    await release();
    await startNew();
    expectEmpty();
    await visit('/clients');
    await visit('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.step).toBe(5);
  });

  it('goes back to the signed form with Continue while no new intake was started', async () => {
    const release = await createThenLeave('drop', () => 200);
    await release();
    await visit('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.creation.isSigned).toBe(true);
    expect(shown.creation.failure).not.toBeNull();
  });

  it('starts empty after a create nobody answered, and its draft opens the client it made', async () => {
    const release = await createThenLeave('lose reply', offline);
    await release();
    server.answer = () => 200;
    await startNew();
    expectEmpty();
    await visit('/clients');
    await visit('/clients/new?draft=d1');
    expect(address()).toBe('/clients/d1');
    expect(done.mock.calls).toEqual([[FROM_CLIENT]]);
  });

  it('starts empty while a create is still running, and still says how it ended', async () => {
    const release = await createThenLeave('lose reply', () => 200);
    await startNew();
    expectEmpty();
    await type('Omar');
    await release();
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(address()).toBe('/clients/new');
    expect(shown.values.name).toBe('Omar');
  });

  it('starts empty when the question sent on leaving a lost create got no answer', async () => {
    await lostCreate();
    server.answer = offline;
    await visit('/clients');
    await startNew();
    expectEmpty();
    expect(warned()).toEqual([]);
  });

  it('starts empty from an address that still names the last draft', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    await visit('/clients');
    await startNew();
    expectEmpty();
    await type('Omar');
    await leaveField();
    expect(shown.values.name).toBe('Omar');
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara');
  });

  it('starts empty from the open draft itself, which stays under New client (O522)', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    await startNew();
    expectEmpty();
    expect(server.drafts.get('d1')?.data.client?.name).toBe('Sara');
    await type('Omar');
    await leaveField();
    expect(address()).toBe('/clients/new?draft=d2');
    await visit('/clients');
    await visit('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara');
  });

  it('shows nothing of the last draft while a new intake waits for its save', async () => {
    server.drafts.set('d1', { ...draftOf('d1', 'Sara'), step: 3 });
    await open('/clients/new?draft=d1');
    await press(() => shown.editStep(1));
    expect(shown.back).toBe(true);
    const release = holdSaves();
    await type('Sara Ahmed');
    await visit('/clients');
    await startNew();
    expect(shown.loading).toBe(true);
    expect(shown.values.name).toBe('');
    expect([shown.step, shown.reached, shown.back, shown.resumedAt]).toEqual([1, 1, false, null]);
    await release(500);
    expect(shown.values.name).toBe('Sara Ahmed');
    expect([shown.reached, shown.back]).toEqual([3, true]);
    expect(shown.resumedAt).not.toBeNull();
  });

  it('keeps answers that could not be saved, says so once, and starts empty after a Retry', async () => {
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    await visit('/clients');
    await startNew();
    expect(shown.values.name).toBe('Sara');
    expect(warned()).toEqual(['Sara is not saved yet. Press Try again, then start a new intake.']);
    await visit('/clients');
    await visit('/clients/new');
    expect(warned()).toHaveLength(1);
    server.answer = () => 200;
    await press(() => shown.retrySave());
    await visit('/clients');
    await startNew();
    expectEmpty();
  });

  it('says a draft discarded elsewhere is gone when it became no client', async () => {
    await filled();
    server.drafts.clear();
    await press(() => shown.next());
    expect(server.clients).toHaveLength(0);
    expect(address()).toBe('/clients');
    expect(warned()).toEqual([
      {
        title: 'This draft is no longer here.',
        detail: 'It was discarded, or it is more than 30 days old.',
      },
    ]);
  });

  it('asks the server about the draft again once the key is too old to be remembered', async () => {
    await lostCreate();
    purgeClientKey();
    const later = Date.now() + 25 * 60 * 60 * 1000;
    vi.spyOn(Date, 'now').mockReturnValue(later);
    await press(() => shown.next());
    expect(server.clients).toHaveLength(1);
    expect(address()).toBe('/clients/d1');
  });

  it('opens the client instead of calling its draft discarded or kept', async () => {
    for (const answer of ['discard', 'keep'] as const) {
      await lostCreate();
      await press(() => shown.close());
      await press(() => shown.leaving[answer]());
      expect(address()).toBe('/clients/d1');
      expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
      done.mockClear();
      act(() => root?.unmount());
      server.clients = [];
    }
  });

  it('asks the server before it ends a visit whose create had no answer', async () => {
    await lostCreate();
    await visit('/clients');
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(address()).toBe('/clients');
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
    expect(server.clients).toHaveLength(1);
  });

  it('keeps the visit when that question gets no answer either', async () => {
    await lostCreate();
    server.answer = offline;
    await visit('/clients');
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.saveState).toBe('failed');
  });

  it('shows a refusal, and names the client, for a coach who left and came back while it waited', async () => {
    for (const answer of ['refuse phone', 200] as const) {
      await filled();
      let reply: (a: typeof answer) => void = () => undefined;
      server.answer = (r) =>
        r.path === '/v1/clients/onboard'
          ? new Promise((resolve) => {
              reply = resolve;
            })
          : 200;
      await press(() => shown.next());
      await visit('/clients');
      await visit('/clients/new');
      expect(shown.loading).toBe(true);
      await press(() => reply(answer));
      if (answer === 200) {
        await arrive();
        expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
      } else {
        expect(shown.step).toBe(1);
        expect(shown.errors.phone).toContain('This number was not accepted.');
        expect(shown.creation.summary?.step).toBe(1);
        expect(shown.values.name).toBe('Sara Ahmed');
      }
      act(() => root?.unmount());
    }
  });

  it('shows the refused field on return when the refusal landed while the coach was away', async () => {
    await filled();
    let reply: (a: 'refuse phone') => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve) => {
            reply = resolve;
          })
        : 200;
    await press(() => shown.next());
    await visit('/clients');
    await press(() => reply('refuse phone'));
    expect(toasts()).toEqual([['error', "The client wasn't created.", 'Open New client']]);
    await visit('/clients/new');
    expect(shown.step).toBe(1);
    expect(shown.errors.phone).toContain('This number was not accepted.');
    expect(shown.creation.failure).toBeNull();
  });

  it('goes to the refused field with the summary, then back to the review', async () => {
    await filled();
    server.answer = onlyCreate('refuse phone');
    await press(() => shown.next());
    expect(shown.step).toBe(1);
    expect(shown.back).toBe(true);
    expect(shown.errors).toEqual({
      phone: 'This number was not accepted. Check it and try again.',
    });
    expect(shown.creation.summary?.lines).toEqual([
      'WhatsApp number: this number was not accepted.',
    ]);
    server.answer = () => 200;
    await press(() => shown.edit({ phone: '0300 5550143' }, ['phone']));
    await press(() => shown.next());
    expect(shown.step).toBe(5);
    expect(shown.creation.summary).toBeNull();
    expect(shown.errors).toEqual({ signature: SIGN_AGAIN });
    await press(() => shown.signPad(PNG));
    await press(() => shown.next());
    await arrive();
    expect(server.clients.map((c) => c.body.client.phone)).toEqual(['+923005550143']);
  });

  it('waits for a save in flight, then creates', async () => {
    await filled();
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.method === 'PUT' && server.sent.length === 1
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await press(() => shown.choose({ clearance: true }));
    await press(() => shown.signPad(PNG));
    await press(() => shown.next());
    expect(paths()).toEqual(['PUT /v1/intake-drafts/d1']);
    await press(() => release(200));
    await arrive();
    expect(paths()).toEqual(['PUT /v1/intake-drafts/d1', ...SAVE_AND_CREATE]);
    expect(server.drafts.size).toBe(0);
    expect(server.clients).toHaveLength(1);
  });

  it('creates after a first save that failed, and never leaves a draft behind', async () => {
    await open('/clients/new');
    server.answer = offline;
    await press(() => shown.edit(ANSWERS));
    for (let step = 1; step < 5; step += 1) await press(() => shown.next());
    await press(() => shown.signPad(PNG));
    await press(() => shown.next());
    expect(shown.creation.failure).toEqual(NOT_CREATED);
    expect(paths()).not.toContain('POST /v1/clients/onboard');
    expect(server.clients).toHaveLength(0);
    server.answer = () => 200;
    await press(() => shown.next());
    await arrive();
    expect(server.clients).toHaveLength(1);
    expect(server.drafts.size).toBe(0);
  });

  it('says the client may be added when only the save before a second try gets no answer', async () => {
    await filled();
    server.answer = onlyCreate('drop');
    await press(() => shown.next());
    await press(() => shown.choose({ name: 'Sara Khan' }));
    await press(() => shown.signPad(PNG));
    server.answer = offline;
    await press(() => shown.next());
    expect(shown.creation.failure?.title).toBe("The server didn't answer.");
    expect(shown.creation.failure?.line).toContain('Sara Ahmed may already be added.');
  });

  it('does not bring the draft back when the coach leaves while it waits', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    await press(() => shown.close());
    expect(shown.leaving.isAsking).toBe(false);
    expect(address()).toBe('/clients');
    await answer(200);
    expect(done.mock.calls).toEqual([['Sara Ahmed added']]);
    expect(address()).toBe('/clients');
    expect(server.drafts.size).toBe(0);
    expect(paths()).toEqual(SAVE_AND_CREATE);
    await visit('/clients/new');
    expect(shown.values.name).toBe('');
  });

  it('says so when it fails after the coach left, and New client shows it again', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    await visit('/clients');
    await answer(500);
    expect(toasts()).toEqual([['error', "The client wasn't created.", 'Open New client']]);
    await visit('/clients/new');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.creation.failure?.line).toContain('Something went wrong.');
    server.answer = () => 200;
    await press(() => shown.next());
    await arrive();
    expect(server.clients).toHaveLength(1);
  });

  it('does not pull a coach who left during the check to the client page', async () => {
    await filled();
    await press(() => shown.next());
    await visit('/clients');
    await arrive();
    expect(address()).toBe('/clients');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('shows nothing of it to another coach', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    await press(() => {
      queryClient.setQueryData(['me'], { ...COACH, userId: 'coach-2' });
    });
    await answer(200);
    await arrive();
    expect(done).not.toHaveBeenCalled();
    expect(shown.creation.isSigned).toBe(false);
    expect(address()).not.toContain('/clients/d1');
  });

  it('keeps the signature out of the drafts, the caches and the address', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    const cached = () =>
      JSON.stringify([
        queryClient
          .getMutationCache()
          .getAll()
          .map((m) => m.state),
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ]);
    expect(cached()).not.toContain(PNG);
    expect(JSON.stringify([...server.drafts.values()])).not.toContain(PNG);
    expect(window.location.href).not.toContain(PNG);
    await answer(200);
    expect(cached()).not.toContain(PNG);
  });

  it('asks for the signature again on a resumed draft', async () => {
    await filled();
    await press(() => shown.close());
    await press(() => shown.leaving.keep());
    await visit('/clients/new?draft=d1');
    expect(shown.step).toBe(5);
    expect(shown.creation.isSigned).toBe(false);
    expect(shown.errors).toEqual({});
    expect(shown.say).not.toContain(SIGN_AGAIN);
    await press(() => shown.next());
    expect(shown.errors.signature).toBe("The client's signature is needed");
    expect(server.clients).toHaveLength(0);
    await press(() => shown.signPad(PNG));
    await press(() => shown.editStep(1));
    await press(() => shown.edit({ name: 'Sara A' }));
    await press(() => shown.next());
    expect(shown.errors).toEqual({ signature: SIGN_AGAIN });
  });

  it.each<[string, 1 | 4, Parameters<Model['edit']>[0]]>([
    ['the name', 1, { name: 'Sara A' }],
    ['an allergy', 4, { dietary: [{ type: 'ALLERGY_SEVERE', code: 'allergen:peanut' }] }],
  ])(
    'clears the signature when %s changes after signing, and says so (O579)',
    async (_, step, patch) => {
      await filled();
      await press(() => shown.editStep(step));
      await press(() => shown.edit(patch));
      expect(shown.creation.isSigned).toBe(false);
      await press(() => shown.next());
      expect(shown.step).toBe(5);
      expect(shown.errors).toEqual({ signature: SIGN_AGAIN });
      expect(shown.say).toBe(`Step 5 of 5, Review and sign. ${SIGN_AGAIN}`);
      expect(shown.creation.signedStrokes()).toEqual([]);
      server.sent = [];
      await press(() => shown.next());
      expect(shown.alert).toBe(SIGN_AGAIN);
      expect(paths()).toEqual([]);
      await press(() => shown.signPad(PNG));
      expect(shown.errors).toEqual({});
      await press(() => shown.next());
      await arrive();
      expect(server.clients).toHaveLength(1);
    },
  );

  it('keeps the signature when the coach only looks, or puts the signed answer back (O579)', async () => {
    const drawnStrokes = [
      [
        { x: 1, y: 1 },
        { x: 9, y: 9 },
      ],
    ];
    await filled();
    await press(() => shown.signPad(PNG, drawnStrokes));
    await press(() => shown.editStep(1));
    await press(() => shown.next());
    expect(shown.creation.isSigned).toBe(true);
    expect(shown.errors).toEqual({});
    await press(() => shown.editStep(1));
    await press(() => shown.edit({ name: 'Sara A' }));
    await press(() => shown.next());
    expect(shown.creation.isSigned).toBe(false);
    await press(() => shown.editStep(1));
    await press(() => shown.edit({ name: 'Sara Ahmed' }));
    await press(() => shown.next());
    expect(shown.creation.isSigned).toBe(true);
    expect(shown.creation.signedStrokes()).toBe(drawnStrokes);
    expect(shown.errors).toEqual({});
  });

  it('gives its draft save and the create 30 seconds each, then can try again for one client', async () => {
    await filled();
    const asked: AbortController[] = [];
    const limits = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const limit = new AbortController();
      asked.push(limit);
      return limit.signal;
    });
    holdCreate();
    await press(() => shown.next());
    expect(new Set(limits.mock.calls.flat())).toEqual(new Set([30_000]));
    expect(shown.creation.phase).toBe('waiting');
    const timedOut = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    await press(() => asked.at(-1)?.abort(timedOut));
    expect(shown.creation.phase).toBe('idle');
    expect(shown.creation.failure?.title).toBe("The server didn't answer.");
    server.answer = () => 200;
    await press(() => shown.next());
    await arrive();
    expect(server.sent.at(-1)?.key).toBe(server.sent.at(-2)?.key);
    expect(server.clients).toHaveLength(1);
    expect(address()).toBe('/clients/d1');
  });

  it('warns before a reload while it waits', async () => {
    await filled();
    const answer = holdCreate();
    await press(() => shown.next());
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);
    await answer(200);
  });
});

describe('a New client save that fails after the coach left (shared 9.61, ADR-0032)', () => {
  const NOT_SAVED = "The draft wasn't saved.";
  const MAY_NOT = 'The draft may not be saved.';
  const pressOpen = () => {
    const last = stayed.mock.lastCall?.[0];
    if (last === undefined) throw new Error('Expected a toast with an Open button');
    act(() => last.button.onPress());
  };
  const signOut = () => {
    act(() => {
      setSessionPresence(false);
      queryClient.clear();
      failedSaves.clear();
      clearKeptValues();
    });
  };
  const comeBackFresh = async (href = '/clients/new') => {
    act(() => root?.unmount());
    document.body.innerHTML = '';
    await open(href);
  };

  it.each([
    [422, 'error', NOT_SAVED],
    [500, 'warning', MAY_NOT],
  ])('says a draft save in flight failed with %s', async (status, kind, words) => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    await leaveField();
    await visit('/clients');
    await release(status);
    expect(toasts()).toEqual([[kind, words, 'Open New client']]);
    pressOpen();
    expect(opened).toHaveBeenCalledWith('/clients/new');
  });

  it('says the save made on leaving failed', async () => {
    await open('/clients/new');
    await type('Sara');
    server.answer = offline;
    await visit('/clients');
    expect(toasts()).toEqual([['warning', MAY_NOT, 'Open New client']]);
    await visit('/clients/new');
    expect(shown.saveState).toBe('failed');
  });

  it('says it without a connection, as a sure failure', async () => {
    await open('/clients/new');
    await type('Sara');
    server.answer = offline;
    onlineManager.setOnline(false);
    await visit('/clients');
    expect(toasts()).toEqual([['error', NOT_SAVED, 'Open New client']]);
    onlineManager.setOnline(true);
  });

  it('names the draft in the place it opens', async () => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    await type('Sara Ahmed');
    server.answer = (r) => (r.method === 'PUT' ? 500 : 200);
    await visit('/clients');
    pressOpen();
    expect(opened).toHaveBeenCalledWith('/clients/new?draft=d1');
    await comeBackFresh('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.saveState).toBe('failed');
  });

  it('says nothing while the coach is on the page', async () => {
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    expect(toasts()).toEqual([]);
    expect(shown.saveState).toBe('failed');
  });

  it('opens with the kept answers until they are saved', async () => {
    await open('/clients/new');
    await type('Sara');
    server.answer = offline;
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    expect(shown.values.name).toBe('Sara');
    await leaveField();
    await visit('/clients');
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  it('stores and shows nothing of a late failure after another coach signed in', async () => {
    await open('/clients/new');
    const release = holdSaves();
    await type('Sara');
    await leaveField();
    await visit('/clients');
    signOut();
    server.coach = { ...COACH, userId: 'coach-2' };
    act(() => setSessionPresence(true));
    await release(500);
    expect(toasts()).toEqual([]);
    server.answer = () => 200;
    await comeBackFresh();
    expect(shown.values.name).toBe('');
    server.coach = COACH;
  });

  it('forgets the kept answers at sign-out', async () => {
    await open('/clients/new');
    await type('Sara');
    server.answer = offline;
    await visit('/clients');
    signOut();
    act(() => setSessionPresence(true));
    server.answer = () => 200;
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  it('keeps the question open with the reason when Keep draft fails', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 422 : 200);
    await type('Sara');
    await askToLeave();
    await keep();
    expect(shown.leaving.isAsking).toBe(true);
    expect(shown.leaving.busy).toBe(null);
    expect(shown.leaving.failure).toMatchObject({
      act: 'keep',
      words: NOT_SAVED,
      isUnsure: false,
    });
    server.answer = () => 500;
    await keep();
    expect(shown.leaving.failure).toMatchObject({ words: MAY_NOT, isUnsure: true });
    server.answer = () => 200;
    await keep();
    expect(address()).toBe('/clients');
    expect(toasts()).toEqual([]);
  });

  it.each([
    [429, false, 'The draft was not discarded. Check your connection, then try again.'],
    [500, true, 'The draft may not be discarded.'],
    [
      502,
      true,
      'The server did not answer, so the draft may not be discarded. Check your connection, then try again.',
    ],
  ])('keeps the question open when Discard fails with %s', async (status, isUnsure, words) => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    server.answer = (r) => (r.method === 'DELETE' ? status : 200);
    await askToLeave();
    await discard();
    expect(shown.leaving.isAsking).toBe(true);
    expect(shown.leaving.failure).toMatchObject({ act: 'discard', words, isUnsure });
    expect(warn).not.toHaveBeenCalled();
    expect(refused).not.toHaveBeenCalled();
    await press(() => shown.leaving.stay());
    expect(shown.leaving.failure).toBe(null);
  });

  it.each([
    [422, 'error', "The draft wasn't discarded."],
    [500, 'warning', 'The draft may not be discarded.'],
  ])('says a Discard failed with %s after the coach left', async (status, kind, words) => {
    server.drafts.set('d1', draftOf('d1', 'Sara'));
    await open('/clients/new?draft=d1');
    const release = holdOnly('DELETE');
    await askToLeave();
    await discard();
    await visit('/clients');
    await release(status);
    expect(toasts()).toEqual([[kind, words, 'Open New client']]);
    expect(warn).not.toHaveBeenCalled();
    expect(refused).not.toHaveBeenCalled();
  });

  it.each(['/clients/new', '/clients/new?draft=d1'])(
    'makes one draft when the first answer was lost and New client opens afresh (%s)',
    async (next) => {
      await open('/clients/new');
      server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
      await type('Sara');
      await leaveField();
      await visit('/clients');
      server.answer = () => 200;
      await comeBackFresh(next);
      await type('Sara Ahmed');
      await leaveField();
      expect([...server.drafts.values()].map((d) => d.data.client?.name)).toEqual(['Sara Ahmed']);
    },
  );

  it('makes one draft when the update after a lost first answer fails too', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await type('Sara');
    await leaveField();
    server.answer = (r) => (r.method === 'PUT' ? 500 : 200);
    await type('Sara A');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    await type('Sara Ahmed');
    await leaveField();
    expect(server.drafts.size).toBe(1);
  });

  it('starts New client empty once that draft was saved after the lost first answer', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await type('Sara');
    await leaveField();
    server.answer = (r) => (r.method === 'PUT' ? 500 : 200);
    await type('Sara A');
    await leaveField();
    server.answer = () => 200;
    await type('Sara Ahmed');
    await leaveField();
    await visit('/clients');
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  const names = () => [...server.drafts.values()].map((d) => d.data.client?.name).sort();
  const lostFirstSave = async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await type('Sara');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
  };

  it('gives a client typed on a blank form their own draft while an earlier save is still out', async () => {
    await open('/clients/new');
    let release: (how: 'lose reply') => void = () => undefined;
    server.answer = (r) =>
      r.method === 'POST'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await type('Sara');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    expect(shown.values.name).toBe('');
    await type('Zed');
    await press(() => release('lose reply'));
    await leaveField();
    expect(names()).toEqual(['Sara', 'Zed']);
  });

  const typedOnAfterTheLostSave = {
    'sex chosen before the name': [
      () => shown.edit({ sex: 'F' }),
      () => shown.edit({ name: 'Sara' }),
    ],
    'a misspelt name corrected': [
      () => shown.edit({ name: 'Sra' }),
      () => shown.edit({ name: 'Sara' }),
    ],
  };
  const reopenedAfter = async (edits: (() => void)[]) => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    for (const edit of edits) {
      await press(edit);
      await leaveField();
    }
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
  };

  it.each(Object.entries(typedOnAfterTheLostSave))(
    'keeps one draft when the form is opened again after %s',
    async (_what, edits) => {
      await reopenedAfter(edits);
      await type('Sara Ahmed');
      await leaveField();
      expect(names()).toEqual(['Sara Ahmed']);
    },
  );

  it.each(Object.entries(typedOnAfterTheLostSave))(
    'leaves no draft when the form opened again after %s is discarded',
    async (_what, edits) => {
      await reopenedAfter(edits);
      await askToLeave();
      await discard();
      expect(names()).toEqual([]);
      expect(done.mock.calls).toEqual([['Draft discarded']]);
    },
  );

  it('leaves no draft when the opened form is renamed and then discarded', async () => {
    await lostFirstSave();
    await type('Zed');
    await askToLeave();
    await discard();
    expect(names()).toEqual([]);
  });

  it('gives a second client of the same name their own draft on a blank form', async () => {
    await open('/clients/new');
    let release: (how: 'lose reply') => void = () => undefined;
    server.answer = (r) =>
      r.method === 'POST'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await type('Sara');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    await type('Sara');
    await press(() => release('lose reply'));
    await leaveField();
    expect(names()).toEqual(['Sara', 'Sara']);
  });

  it('deletes the draft whose first answer was lost when the coach discards it', async () => {
    await lostFirstSave();
    await askToLeave();
    await discard();
    expect(names()).toEqual([]);
    expect(done.mock.calls).toEqual([['Draft discarded']]);
  });

  it('forgets the answers once their draft is saved after a discard that failed', async () => {
    await lostFirstSave();
    server.answer = (r) => (r.method === 'DELETE' ? 500 : 200);
    await askToLeave();
    await discard();
    await press(() => shown.leaving.stay());
    server.answer = () => 200;
    await type('Sara Ahmed');
    await leaveField();
    await visit('/clients');
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  it('keeps the unsaved New client answers when another draft is discarded', async () => {
    server.drafts.set('d9', draftOf('d9', 'Bo'));
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh('/clients/new?draft=d9');
    await askToLeave();
    await discard();
    await comeBackFresh();
    expect(shown.values.name).toBe('Sara');
  });

  it('sends a new key after the kept first save was refused', async () => {
    const keys = () => server.sent.filter((r) => r.method === 'POST').map((r) => r.key);
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 422 : 200);
    await type('Sara');
    await leaveField();
    await visit('/clients');
    const refusedKeys = keys();
    server.answer = () => 200;
    await comeBackFresh();
    await type('Sara Ahmed');
    await leaveField();
    expect(refusedKeys).not.toContain(keys().at(-1));
  });

  it('leaves newer answers alone when New client is only opened and left again', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await type('Sra');
    await leaveField();
    await type('Sara');
    await leaveField();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh('/clients/new?draft=d1');
    await type('Sara Ahmed Khan');
    await leaveField();
    await visit('/clients');
    await comeBackFresh();
    expect(shown.values.name).toBe('');
    await visit('/clients');
    expect(names()).toEqual(['Sara Ahmed Khan']);
  });

  it('makes one draft when the coach left while the first save was still out', async () => {
    await open('/clients/new');
    let release: (how: 'lose reply') => void = () => undefined;
    server.answer = (r) =>
      r.method === 'POST'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await type('Sara');
    await leaveField();
    await visit('/clients');
    await press(() => release('lose reply'));
    server.answer = () => 200;
    await comeBackFresh();
    await type('Sara Ahmed');
    await leaveField();
    expect(names()).toEqual(['Sara Ahmed']);
  });

  it('can still discard the draft when the repeat of a lost first save was forbidden', async () => {
    await open('/clients/new');
    server.answer = (r) => (r.method === 'POST' ? 'lose reply' : 200);
    await type('Sara');
    await leaveField();
    server.answer = (r) => (r.method === 'POST' ? 403 : 200);
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    await askToLeave();
    await discard();
    expect(names()).toEqual([]);
  });

  it('creates the client from the draft whose first answer was lost', async () => {
    server.answer = (r) =>
      r.method === 'POST' && r.path === '/v1/intake-drafts' ? 'lose reply' : 200;
    await filled();
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh();
    await press(() => shown.signPad('cG5n'.repeat(12)));
    await press(() => shown.next());
    expect(server.clients).toHaveLength(1);
    expect(names()).toEqual([]);
  });

  it('keeps the answers as they stood when Create was pressed', async () => {
    await filled();
    await press(() => shown.edit({ name: 'Sara A' }));
    await press(() => shown.signPad('cG5n'.repeat(12)));
    server.answer = (r) => (r.method === 'PUT' ? new Promise(() => undefined) : 200);
    await press(() => shown.next());
    await visit('/clients');
    server.answer = () => 200;
    await comeBackFresh('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara A');
  });

  it('starts New client empty after the client was created', async () => {
    await filled();
    await press(() => shown.next());
    expect(server.clients).toHaveLength(1);
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  it('says a draft surely was not kept without a connection', async () => {
    await open('/clients/new');
    await type('Sara');
    server.answer = offline;
    onlineManager.setOnline(false);
    await askToLeave();
    await keep();
    onlineManager.setOnline(true);
    expect(shown.leaving.failure).toMatchObject({ act: 'keep', isUnsure: false });
  });

  it('forgets the kept answers once the coach discards them', async () => {
    await open('/clients/new');
    server.answer = offline;
    await type('Sara');
    await leaveField();
    await askToLeave();
    server.answer = () => 200;
    await discard();
    await comeBackFresh();
    expect(shown.values.name).toBe('');
  });

  const ANSWERS = {
    name: 'Sara Ahmed',
    sex: 'F',
    dob: '1994-03-12',
    phone: '0300 5550142',
    heightCm: '165',
    weight: '78',
    activity: '1.375',
    goal: 'LOSE',
    targetWeight: '68',
  } as const;
  const filled = async () => {
    await open('/clients/new');
    await press(() => shown.edit(ANSWERS));
    for (let step = 1; step < 5; step += 1) await press(() => shown.next());
    await press(() => shown.signPad('cG5n'.repeat(12)));
  };
  const createThenLeave = async (answer: number, later = 200) => {
    await filled();
    let release: (status: number) => void = () => undefined;
    server.answer = (r) =>
      r.path === '/v1/clients/onboard'
        ? new Promise((resolve) => {
            release = resolve;
          })
        : 200;
    await press(() => shown.next());
    await visit('/clients');
    server.answer = () => later;
    await press(() => release(answer));
  };

  it.each([
    [500, 200, 'error', "The client wasn't created."],
    [
      429,
      500,
      'warning',
      {
        title: 'Sara Ahmed may already be added.',
        detail: 'Check Clients before you start again.',
      },
    ],
    [
      500,
      500,
      'warning',
      {
        title: 'Sara Ahmed may already be added.',
        detail: 'Check Clients before you start again.',
      },
    ],
  ])('says a create failed with %s, the draft then %s', async (status, later, kind, words) => {
    await createThenLeave(status, later);
    expect(toasts()).toEqual([[kind, words, 'Open New client']]);
    expect(warn).not.toHaveBeenCalled();
    expect(refused).not.toHaveBeenCalled();
  });

  it('opens a create that never reached the server with every answer and no signature', async () => {
    await filled();
    server.answer = offline;
    await press(() => shown.next());
    server.answer = () => 200;
    await comeBackFresh('/clients/new?draft=d1');
    expect(shown.values.name).toBe('Sara Ahmed');
    expect(shown.creation.isSigned).toBe(false);
  });
});

describe('the field Continue refused', () => {
  it('is not focused again when the coach comes back after correcting it', async () => {
    server.answer = offline;
    await open('/clients/new');
    const focus = vi.fn();
    await press(() => shown.target('waistCm')({ focus }));
    await press(() =>
      shown.edit({ name: 'Sara', sex: 'F', dob: '1994-03-12', phone: '0300 5550142' }),
    );
    await press(() => shown.next());
    await press(() =>
      shown.edit({ heightCm: '170', weight: '70', activity: '1.55', waistCm: 'abc' }),
    );
    await press(() => shown.next());
    expect(focus).toHaveBeenCalledTimes(1);
    await press(() => shown.edit({ waistCm: '80' }, ['waistCm']));
    await visit('/clients');
    await visit('/clients/new');
    expect(shown.values.waistCm).toBe('80');
    expect(focus).toHaveBeenCalledTimes(1);
  });
});
