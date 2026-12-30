// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ApplyResult, ProgressSeries } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as PlateRowModule from '../../../packages/app/src/features/check-in-deck/components/check-in-plate-row';
import type { CheckInModel } from '../../../packages/app/src/features/check-in-deck/use-check-in-screen';
import type { ClientPageView } from '../../../packages/app/src/features/client-page/client-page-view';
import type * as FigureModule from '../../../packages/app/src/features/client-page/components/client-page-figure';
import type * as PrefetchModule from '../../../packages/app/src/features/shell/router-prefetch-context';
import type * as RoutePrefetchModule from '../../../packages/app/src/features/shell/use-route-prefetch';

/**
 * Finding 7 (PR 528, ruling O400): the moves from a Glass Deck screen into a panel route find the route ready, as a
 * `Link` in view does (Next `link.md`), so the frame's transition starts at once. "Log weigh-in" is a plain
 * navigation, so it is the app's link. The check-in's "Log vitals" and "Open draft" are Glass Deck buttons, so the
 * row prefetches what it shows when it draws (Next `prefetching.md`: `router.prefetch` in an effect), never on the
 * press.
 */

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/clients/c1',
}));
vi.mock('solito/link', async () => {
  const { createElement } = await import('react');
  return {
    Link: ({
      href,
      className,
      children,
    }: {
      href: string;
      className?: string;
      children: ReactNode;
    }) => createElement('a', { href, className }, children),
  };
});
// The figure's chart is not what these cases read.
vi.mock('../../../packages/app/src/features/client-page/use-client-page-chart', () => ({
  useClientPageChart: () => ({ model: null, ranges: [], legend: [], caption: '', range: 'recent' }),
}));
vi.mock('@gymos/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof UiKit>()),
  GdWeighInChart: () => null,
}));

let ui: typeof UiKit;
let row: typeof PlateRowModule;
let figure: typeof FigureModule;
let prefetchContext: typeof PrefetchModule;
let routePrefetch: typeof RoutePrefetchModule;
beforeAll(async () => {
  // jsdom has no media queries. React Native Web still listens with the old addListener.
  window.matchMedia = (query: string) => {
    const mql = {
      media: query,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    };
    return mql;
  };
  ui = await import('@gymos/ui');
  row =
    await import('../../../packages/app/src/features/check-in-deck/components/check-in-plate-row');
  figure =
    await import('../../../packages/app/src/features/client-page/components/client-page-figure');
  prefetchContext =
    await import('../../../packages/app/src/features/shell/router-prefetch-context');
  routePrefetch = await import('../../../packages/app/src/features/shell/use-route-prefetch');
}, 60_000);

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.clearAllMocks();
});
const draw = (node: ReactNode, prefetch: (href: string) => void = () => undefined) => {
  const host = document.createElement('div');
  root = createRoot(host);
  act(() =>
    root?.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        <prefetchContext.RouterPrefetchContext value={prefetch}>
          {node}
        </prefetchContext.RouterPrefetchContext>
      </ui.TamaguiProvider>,
    ),
  );
  return host;
};

describe('the client page: "Log weigh-in"', () => {
  it("is the app link to the client's vitals, so Next prefetches it in view", () => {
    const v: ClientPageView = {
      steps: [],
      state: {
        icon: 'check',
        label: 'On track',
        short: 'On track',
        family: 'clear',
        color: 'ink2',
      },
      offTrack: false,
      calmNext: null,
      safety: null,
      metric: null,
      pace: null,
      weighIns: [],
    };
    const series: ProgressSeries = { today: '2026-12-18', goal: null, events: [] };
    const host = draw(
      <figure.ClientPageFigure
        v={v}
        series={series}
        units={{ weight: 'kg', height: 'cm', length: 'cm' }}
        desktop={false}
        rise={false}
        reduced={false}
        onSay={() => undefined}
        logWeighInHref="/clients/c1/vitals/new"
      />,
    );
    const link = host.querySelector('a.few-go');
    expect(link?.getAttribute('href')).toBe('/clients/c1/vitals/new');
    expect(link?.textContent).toBe('Log weigh-in');
    expect(host.querySelector('button.few-go')).toBeNull();
  });
});

describe("the check-in's action row", () => {
  const noop = () => undefined;
  const values: CheckInModel['form']['values'] = {
    weight: '',
    adherence: null,
    notes: '',
    rhr: '',
    sys: '',
    dia: '',
    fat: '',
    muscle: '',
    waist: '',
    hip: '',
    chest: '',
  };
  const form = (): CheckInModel['form'] => ({
    values,
    initial: values,
    edit: noop,
    reset: noop,
    restore: noop,
    check: () => ({ errors: {}, adherence: undefined, first: null, open: null, alert: '' }),
    dirty: false,
    errors: {},
    adherenceError: undefined,
    open: null,
    toggle: noop,
    failure: null,
    unclear: null,
    lastTry: { current: null },
    fail: noop,
    clearFailure: noop,
    phase: 'idle',
    setPhase: noop,
    focus: noop,
    checkWeight: noop,
    target: () => noop,
  });
  type View = NonNullable<CheckInModel['view']>;
  const view = (action: View['action']): View => ({
    state: { label: 'On track', icon: null, tone: 'ink2' },
    title: [],
    body: [],
    small: null,
    flags: [],
    redFlag: false,
    pace: null,
    targets: null,
    action,
    message: false,
  });
  const model = (over: Partial<CheckInModel> = {}): CheckInModel => ({
    mounted: true,
    desktop: false,
    reduced: false,
    offline: false,
    mode: 'done',
    clientId: 'c1',
    visit: 0,
    name: 'Today',
    first: 'Today',
    units: { weight: 'kg', length: 'cm' },
    goal: null,
    bodyFat: null,
    plan: null,
    around: {
      due: null,
      before: null,
      weighIns: [],
      earlier: null,
      later: null,
      nextDue: null,
      latest: true,
    },
    row: {
      id: 'k1',
      clientId: 'c1',
      goalId: 'g1',
      scheduledFor: '2026-12-18',
      completedAt: '2026-12-18T10:00:00Z',
      vitalsId: null,
      adherenceRating: null,
      coachNotes: null,
      engineOutput: null,
      status: 'COMPLETED',
    },
    verdict: null,
    view: view('done'),
    form: form(),
    direction: 1,
    open: false,
    toggleOpen: noop,
    formOpen: false,
    noteBox: { position: 'absolute', top: 0, bottom: 72, start: 0, end: 0 },
    dirty: false,
    saving: false,
    ask: (go) => {
      go();
      return false;
    },
    say: '',
    alert: '',
    sheet: null,
    keepEditing: noop,
    discard: noop,
    titleRef: { current: null },
    primaryRef: { current: null },
    primaryBox: noop,
    headRef: { current: null },
    againRef: { current: null },
    againBox: noop,
    keepRef: { current: null },
    keepBox: noop,
    scrollRef: { current: null },
    enterFrom: () => noop,
    announce: noop,
    phone: null,
    save: noop,
    isConfirming: false,
    confirmWords: null,
    confirm: noop,
    closeConfirm: noop,
    checkAgain: noop,
    checkAgainRef: { current: null },
    checkAgainBox: noop,
    confirmRef: { current: null },
    saveBox: { current: null },
    confirmBox: noop,
    startEdit: noop,
    endEdit: () => false,
    leaveDone: vi.fn(),
    applyPhase: 'idle',
    applying: false,
    applyError: null,
    applied: null,
    runApply: vi.fn(),
    reason: {
      line: '',
      actLabel: '',
      open: false,
      target: null,
      value: '',
      error: '',
      fieldRef: { current: null },
      set: noop,
      ask: noop,
      close: noop,
      act: noop,
    },
    sent: null,
    fromToday: false,
    nextClient: null,
    nextBatch: vi.fn(),
    earlier: null,
    later: null,
    openSaved: noop,
    vitalsHref: '/clients/c1/vitals/new',
    draftHref: '/clients/c1/plan',
    logVitals: vi.fn(),
    openDraft: vi.fn(),
    retry: noop,
    ...over,
  });
  const applied: ApplyResult = {
    plan: {
      id: 'p3',
      clientId: 'c1',
      version: 3,
      title: null,
      status: 'DRAFT',
      targets: { kcal: 2000, proteinG: 100, fatG: 60, carbsG: 265, fiberG: 25 },
      publishedAt: null,
    },
    items: [],
    diff: [],
  };

  it('prefetches the vitals route when it draws "Log vitals", before any press', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(<row.CheckInPlateRow m={model({ view: view('vitals') })} />, prefetch);
    expect(prefetch.mock.calls.map((c) => c[0])).toContain('/clients/c1/vitals/new');
    expect(push).not.toHaveBeenCalled();
  });

  it('prefetches it too when "Log vitals" is the quiet button beside the next client', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(
      <row.CheckInPlateRow
        m={model({
          view: view('vitals'),
          fromToday: true,
          nextClient: {
            id: 'k2',
            clientId: 'c2',
            clientName: 'Demo client 2',
            goalId: 'g2',
            scheduledFor: '2026-12-18',
            status: 'DUE',
            overdueDays: 0,
          },
        })}
      />,
      prefetch,
    );
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/c1/vitals/new']);
  });

  it('prefetches the plan editor when it draws "Open draft"', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(<row.CheckInPlateRow m={model({ applied })} />, prefetch);
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/c1/plan']);
  });

  it('prefetches nothing when its buttons stay on the screen', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(<row.CheckInPlateRow m={model()} />, prefetch);
    expect(prefetch).not.toHaveBeenCalled();
  });
});

describe('a list of routes', () => {
  const Routes = ({ hrefs }: { hrefs: readonly string[] }) => {
    routePrefetch.useRoutePrefetch(hrefs);
    return null;
  };

  it('prefetches each route once', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(<Routes hrefs={['/clients/c1', '/clients/c1/check-in']} />, prefetch);
    expect(prefetch.mock.calls.map((c) => c[0])).toEqual(['/clients/c1', '/clients/c1/check-in']);
  });

  it('prefetches nothing when the list is empty (B27)', () => {
    const prefetch = vi.fn<(href: string, o?: unknown) => void>();
    draw(<Routes hrefs={[]} />, prefetch);
    expect(prefetch).not.toHaveBeenCalled();
  });
});
