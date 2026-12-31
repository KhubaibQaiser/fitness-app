// @vitest-environment jsdom
import { act, createRef, type ComponentType } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import type { ProgressCheckIn, ProgressSeries, ProgressVitals } from '@gymos/contracts';
import type { UnitPrefs } from '@gymos/core/units';
import type * as UiKit from '@gymos/ui';
import { progressVitals } from '../../../packages/app/src/features/client-page/client-page-progress-fixture';
import type * as Screen from '../../../packages/app/src/features/client-page/client-page-screen';
import type * as PageCss from '../../../packages/app/src/features/client-page/client-page-web-css';
import type * as ProgressRoot from '../../../packages/app/src/features/client-page/components/client-page-progress-section/components/client-page-progress-root';
import type * as Skeleton from '../../../packages/app/src/features/client-page/components/client-page-skeleton';
import type { ProgressQuery } from '../../../packages/app/src/features/client-page/use-client-page-progress';
import { stubFinishedAccountAnimations } from './account-test-fixtures';

/**
 * The client page on the web, layout v3 (client-page design 3.2, 5.6, 5.7, 5.9, 10.5; O411, O414): one column,
 * the notes at the bottom of Overview only, Plan's wells under the plan, the skeleton to match. Then Progress's
 * section in the DOM (5.8, 5.10, 6, 9; the review of #537, finding 3): the slider's keys and words, the live region,
 * `aria-busy`, the focus moves and the range's fades. packages/app's vitest runs in node, so these run here.
 */

// jsdom lays nothing out: a View that asks for its layout gets a 300 x 100 box, so the chart's layers draw.
vi.mock('react-native', async () => {
  const rnw = await vi.importActual<{ View: ComponentType<Record<string, unknown>> }>(
    'react-native-web',
  );
  const { createElement } = await import('react');
  const { useClientPageTestLayout } = await import('./use-client-page-test-layout');
  const View = (props: Record<string, unknown>) => {
    useClientPageTestLayout(props.onLayout);
    return createElement(rnw.View, props);
  };
  return { ...rnw, View };
});
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/',
}));

// The screen's model is the hook's; the test gives the parts the layout reads.
const model = vi.hoisted((): { current: Record<string, unknown> } => ({ current: {} }));
vi.mock('../../../packages/app/src/features/client-page/use-client-page', () => ({
  useClientPage: () => model.current,
}));
// Parts with their own tests, stood in by a marker so the order of the blocks can be read, or by nothing.
vi.mock('../../../packages/app/src/features/client-page/components/client-page-figure', () => ({
  ClientPageFigure: () => <i data-part="figure" />,
}));
vi.mock('../../../packages/app/src/features/client-page/components/client-page-steps', () => ({
  ClientPageSteps: () => <i data-part="steps" />,
}));
vi.mock(
  '../../../packages/app/src/features/client-page/components/client-page-menu/client-page-menu',
  () => ({
    ClientPageMenu: () => null,
  }),
);
vi.mock(
  '../../../packages/app/src/features/client-page/components/client-page-notes/components/client-page-note-sheet',
  () => ({
    ClientPageNoteSheet: () => null,
  }),
);

const KG = { weight: 'kg', height: 'cm', length: 'cm' } as const;
const TODAY = '2026-12-18';
const day = (n: number) =>
  new Date(Date.parse(`${TODAY}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
/** Fifteen weekly check-ins ending 3 days ago, 84 down 0.2 a week. */
const checkIns = (n = 15): ProgressCheckIn[] =>
  Array.from({ length: n }, (_, i): ProgressCheckIn => ({
    kind: 'CHECK_IN',
    id: `k${i}`,
    goalId: 'g',
    date: day(-3 - (n - 1 - i) * 7),
    status: 'COMPLETED',
    completedAt: null,
    weightKg: 84 - 0.2 * i,
    changeKg: i === 0 ? null : -0.2,
    adherenceRating: 4,
    verdict: 'HOLD',
    verdictReasons: null,
    coachNotes: null,
  }));
const series = (): ProgressSeries => ({
  today: TODAY,
  goal: {
    id: 'g',
    preset: 'LOSE',
    rate: 'STANDARD',
    startDate: day(-3 - 14 * 7),
    startWeightKg: 84.2,
    targetWeightKg: 78,
    targetDate: null,
    expectedWeeklyDeltaKg: -0.25,
    targetKcal: null,
    initialTargets: null,
    tdeeEstimate: null,
    checkinWeekday: 5,
    status: 'ACTIVE',
  },
  events: checkIns(),
});

let ui: typeof UiKit;
let screen: typeof Screen;
let skeleton: typeof Skeleton;
let sheet: typeof PageCss;
let progress: typeof ProgressRoot;
let animate: MockInstance<Element['animate']>;
let restoreAnimations: (() => void) | undefined;
beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', (media: string) =>
    Object.assign(new EventTarget(), {
      media,
      matches: false,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
    }),
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = () => undefined;
      unobserve = () => undefined;
      disconnect = () => undefined;
    },
  );
  // jsdom has no Web Animations: record the calls, every animation ends at once.
  restoreAnimations = stubFinishedAccountAnimations();
  animate = vi.spyOn(Element.prototype, 'animate');
  Element.prototype.scrollTo = () => undefined;
  ui = await import('@gymos/ui');
  screen = await import('../../../packages/app/src/features/client-page/client-page-screen');
  sheet = await import('../../../packages/app/src/features/client-page/client-page-web-css');
  skeleton =
    await import('../../../packages/app/src/features/client-page/components/client-page-skeleton');
  progress =
    await import('../../../packages/app/src/features/client-page/components/client-page-progress-section/components/client-page-progress-root');
}, 60_000);

afterAll(() => {
  restoreAnimations?.();
  vi.unstubAllGlobals();
});

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  animate.mockClear();
});
const render = (node: React.ReactNode) => {
  // A second render in one test updates the same tree, as a refetch would.
  if (root === null) {
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    root = createRoot(host);
  }
  act(() =>
    root?.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        {node}
      </ui.TamaguiProvider>,
    ),
  );
};
const $ = (sel: string) => document.querySelector<HTMLElement>(sel);
const $$ = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
const headings = (el: Element | null) =>
  Array.from(el?.querySelectorAll('h3') ?? []).map((h) => h.textContent);

const page = (shown: 'overview' | 'progress' | 'plan', covered = false) => {
  const s = series();
  const plan = {
    kind: 'plan',
    version: 3,
    chip: { label: 'Published', dot: 'filled' },
    since: 'since Wed 11 Nov',
    kcal: '2,100',
    macros: [
      { id: 'protein', kcal: 600, grams: 150 },
      { id: 'carbs', kcal: 840, grams: 210 },
      { id: 'fat', kcal: 630, grams: 70 },
    ],
    fibreG: 30,
    barName: 'Share',
    line: null,
    action: { label: 'View plan', primary: false },
    href: '/clients/c1/plan',
  };
  model.current = {
    refs: {},
    view: { state: null, safety: null, steps: [], calmNext: null },
    data: { client: { name: 'Demo client 12' } },
    shown,
    section: shown,
    loading: false,
    failed: false,
    desktop: true,
    hydrated: true,
    reduced: true,
    entrance: false,
    progress: { data: s, isError: false, isFetching: false, refetch: vi.fn() },
    clientId: 'c1',
    units: KG,
    birthDate: {
      value: '',
      saving: false,
      asking: false,
      question: null,
      failure: null,
      bounds: {},
    },
    facts: [
      { rows: [{ label: 'Goal', value: 'Lose weight' }] },
      { label: 'Measurements', rows: [{ label: 'Waist', value: '92 cm' }] },
      { rows: [{ label: 'Age', value: '31 yr' }] },
    ],
    notes: {
      items: [{ id: 'n1', body: '<p>Sleep is better.</p>', createdAt: `${day(-2)}T09:00:00Z` }],
      pending: false,
      failed: false,
      retry: vi.fn(),
    },
    note: { show: vi.fn() },
    sections: {
      series: s,
      steps: shown === 'overview',
      figure: shown === 'overview',
      plan,
      planGoal: [{ label: 'Objective', value: 'Lose weight' }],
      planDiet: [],
      goalHref: '/clients/c1/goal/new',
      dietHref: '/clients/c1/dietary',
    },
    items: [],
    menu: null,
    say: '',
    go: vi.fn(),
    onSay: vi.fn(),
    onSection: vi.fn(),
    onBack: vi.fn(),
    onMore: vi.fn(),
    onItem: vi.fn(),
    onCloseMenu: vi.fn(),
    retry: vi.fn(),
  };
  render(
    <screen.ClientPageScreen
      clientId="c1"
      section={shown}
      gone={false}
      onGone={vi.fn()}
      covered={covered}
    />,
  );
};

describe('a form over the page (O505)', () => {
  it('marks the page as covered, and hides its main button from the desktop width up', () => {
    page('overview', true);
    expect($('.gd-cp')?.classList.contains('cov')).toBe(true);
    const css = sheet.clientPageWebCss();
    const rule = css.indexOf('.cov .s-row');
    expect(css.slice(css.lastIndexOf('@media', rule), rule)).toContain('(min-width:1024px)');
    expect(css.slice(rule, css.indexOf('}', rule))).toContain('visibility:hidden');
    page('overview');
    expect($('.gd-cp')?.classList.contains('cov')).toBe(false);
  });
});

describe('layout v3: one column in every section (O411, O414)', () => {
  it('has no side column in any section', () => {
    for (const s of ['overview', 'progress', 'plan'] as const) {
      page(s);
      expect($$('aside')).toHaveLength(0);
      expect($$('.r-side')).toHaveLength(0);
    }
  });

  it('Overview: the steps, the figure, then the details and the notes at the bottom; no last-note well', () => {
    page('overview');
    const pg = $('.pg');
    const order = Array.from(
      pg?.querySelectorAll<HTMLElement>('[data-part], .r-main > *') ?? [],
    ).map((el) => el.dataset.part ?? el.getAttribute('aria-label') ?? headings(el)[0]);
    expect(order).toEqual(['steps', 'figure', 'Details', 'Notes']);
    expect(headings(pg).some((h) => h.startsWith('Last note'))).toBe(false);
    expect($('.r-main .kvw')?.children).toHaveLength(3);
    expect($('.r-main')?.textContent).toContain('31 yr');
  });

  it('Progress: the section at the full width, with no notes', () => {
    page('progress');
    expect($('.r-main > .pgs')).not.toBeNull();
    expect(headings($('.pg'))).not.toContain('Notes');
  });

  it('Plan: the plan, "View plan", then the Goal and Dietary profile wells under it', () => {
    page('plan');
    const main = $('.r-main');
    expect(main?.lastElementChild?.classList.contains('pl2')).toBe(true);
    expect(headings(main?.lastElementChild ?? null)).toEqual(['Goal', 'Dietary profile']);
    expect(main?.textContent).toContain('View plan');
    expect(main?.textContent).not.toContain('Open plan');
  });

  it('the skeleton draws each section its own blocks and nothing under them (O418)', () => {
    render(<skeleton.ClientPageSkeleton section="overview" />);
    expect($$('.sk .r-side')).toHaveLength(0);
    expect($('.sk > .r-step > i.skst')).not.toBeNull();
    // The figure: the metric's three blocks, the plot box and the pace's lines; no details block under it.
    expect($$('.sk > .r-fig > .metric > i')).toHaveLength(3);
    expect($('.sk > .r-fig > i.skf')).not.toBeNull();
    expect($$('.sk > .r-fig .skpc > i')).toHaveLength(2);
    expect($$('.sk > .r-main')).toHaveLength(0);
    act(() => root?.unmount());
    root = null;
    render(<skeleton.ClientPageSkeleton section="progress" />);
    expect($$('.sk .r-side')).toHaveLength(0);
    expect($$('.sk > .r-main')).toHaveLength(1);
    expect($$('.sk > .r-main > .sk.in > *')).toHaveLength(3);
    expect($$('.sk > .r-main > *')).toHaveLength(1);
    act(() => root?.unmount());
    root = null;
    render(<skeleton.ClientPageSkeleton section="plan" />);
    // Plan: the head, the kcal, the bar, the key and the action, in the loaded block's own wrappers; no wells.
    const main = $('.sk > .r-main');
    expect(
      Array.from(main?.children ?? []).map((el) => el.className.replace(/\b_\S+/g, '').trim()),
    ).toEqual([
      expect.stringContaining('pl-h'),
      expect.stringContaining('pl-k'),
      expect.stringContaining('skbar'),
      expect.stringContaining('skkey'),
      expect.stringContaining('pl-a'),
    ]);
    expect($$('.sk .pl2, .sk .gd-well')).toHaveLength(0);
  });
});

describe('Progress in the DOM (review of #537, finding 3)', () => {
  const say = vi.fn();
  const go = vi.fn();
  const scroller = createRef<HTMLDivElement>();
  const query = (over: Partial<ProgressQuery> = {}): ProgressQuery => ({
    data: series(),
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    ...over,
  });
  const section = (q: ProgressQuery, reduced = false, units: UnitPrefs = KG) =>
    render(
      <div className="gd-cp">
        <div ref={scroller}>
          <progress.ClientPageProgress
            query={q}
            clientId="c1"
            units={units}
            reduced={reduced}
            desktop
            scroller={scroller}
            say={say}
            onGo={go}
          />
        </div>
      </div>,
    );
  const faded = () =>
    animate.mock.calls.filter((_, index) => {
      const node = animate.mock.contexts[index];
      return node instanceof Element && node.getAttribute('data-gdq') === 'fade';
    });
  const slider = () => {
    const el = $('[role=slider]');
    if (el === null) throw new Error('no slider');
    return el;
  };
  const key = (el: Element, k: string) =>
    act(() => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    });
  const click = (el: Element | null) =>
    act(() => {
      if (!(el instanceof HTMLElement)) throw new Error('Expected a clickable HTML element');
      el.click();
    });
  const button = (name: string) =>
    $$('button,[role=button]').find((b) => b.textContent.trim() === name) ?? null;
  afterEach(() => {
    say.mockClear();
    go.mockClear();
  });

  it('the slider says nothing is picked, then steps through the check-ins with the arrows, Home and End', () => {
    section(query());
    const s = slider();
    expect(s.getAttribute('aria-valuetext')).toBe('No check-in picked');
    key(s, 'ArrowLeft');
    const max = Number(s.getAttribute('aria-valuemax'));
    expect(s.getAttribute('aria-valuenow')).toBe(String(max));
    expect(s.getAttribute('aria-valuetext')).toMatch(/kg/);
    key(s, 'Home');
    expect(s.getAttribute('aria-valuenow')).toBe('1');
    key(s, 'ArrowRight');
    expect(s.getAttribute('aria-valuenow')).toBe('2');
    key(s, 'End');
    expect(s.getAttribute('aria-valuenow')).toBe(String(max));
  });

  it('Enter on the slider opens that check-in row', () => {
    section(query());
    const s = slider();
    key(s, 'End');
    key(s, 'Enter');
    const open = $$('.qtl>li.is-open');
    expect(open).toHaveLength(1);
    expect(open[0]?.dataset.id).toBe('k14');
    expect(open[0]?.querySelector('.qrw')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('"Show 3 more" says so and moves focus to the first row it added, the 13th check-in', () => {
    section(query());
    click(button('Show 3 more'));
    expect(say).toHaveBeenLastCalledWith('Showing 3 more.');
    expect(document.activeElement?.closest('li')?.dataset.id).toBe('k2');
    expect(button('Show 3 more')).toBeNull();
  });

  it('a failed refetch says so and shows Try again; Try again focuses the section and refetches', () => {
    const q = query();
    section(q);
    section({ ...q, isError: true });
    expect(say).toHaveBeenLastCalledWith("Can't load progress.");
    expect($('.pgs')?.getAttribute('aria-busy')).toBe('false');
    click(button('Try again'));
    expect(q.refetch).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe($('.pgs'));
    section({ ...q, isError: true, isFetching: true });
    expect(say).toHaveBeenLastCalledWith('Loading progress.');
    expect($('.pgs')?.getAttribute('aria-busy')).toBe('true');
    section(q);
    expect($('.pgs')?.getAttribute('aria-busy')).toBe('false');
  });

  it('the range and the filter are said in the live region', () => {
    section(query());
    click(button('Recent'));
    expect(say).toHaveBeenLastCalledWith('Last 8 check-ins.');
    click(button('Everything'));
    expect(say).toHaveBeenLastCalledWith(
      'Everything: check-ins, other weigh-ins and plan versions.',
    );
  });

  it('updates visible weigh-in measurements when only the length unit changes', () => {
    const s = series();
    const q = query({
      data: { ...s, events: [...s.events, progressVitals(day(-1), 83, { waistCm: 91.44 })] },
    });
    section(q);
    click(button('Everything'));
    expect($('.qtl')?.textContent).toMatch(/waist 91\.4\s*cm/);

    section(q, false, { ...KG, length: 'in' });
    expect($('.qtl')?.textContent).toMatch(/waist 36(?:\.0)?\s*in/);
  });

  it('a range change fades the replaced parts in over 240 ms on OUT after 120 ms; 120 ms reduced (7.11)', () => {
    section(query());
    expect(faded()).toHaveLength(0);
    click(button('Recent'));
    expect(faded().length).toBeGreaterThan(0);
    expect(faded()[0]?.[1]).toMatchObject({
      duration: 240,
      delay: 120,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
    animate.mockClear();
    section(query(), true);
    click(button('Goal'));
    expect(faded()[0]?.[1]).toMatchObject({ duration: 120, delay: 0 });
  });

  it('the filter fades the replaced marks in over 240 ms on OUT, 120 ms reduced (7.11)', () => {
    const s = series();
    const date = day(-10);
    const vitals: ProgressVitals = {
      kind: 'VITALS',
      id: 'v1',
      date,
      recordedAt: `${date}T10:00:00Z`,
      weightKg: 83,
      bodyFatPct: null,
      muscleMassKg: null,
      chestCm: null,
      waistCm: null,
      hipCm: null,
      armCm: null,
      armLeftCm: null,
      armRightCm: null,
      thighCm: null,
      thighLeftCm: null,
      thighRightCm: null,
      restingHr: null,
      bpSystolic: null,
      bpDiastolic: null,
      notes: null,
    };
    const q = query({ data: { ...s, events: [...s.events, vitals] } });
    section(q);
    const before = $$('[data-gdq=fade]').length;
    click(button('Everything'));
    // The extra marks (other weigh-ins, plan versions) are a fade layer of their own, and they fade with the rest.
    expect($$('[data-gdq=fade]').length).toBeGreaterThan(before);
    expect(faded().length).toBe($$('[data-gdq=fade]').length);
    expect(faded()[0]?.[1]).toMatchObject({
      duration: 240,
      delay: 0,
      easing: 'cubic-bezier(.22,1,.36,1)',
    });
    animate.mockClear();
    section(q, true);
    click(button('Check-ins'));
    expect(faded()[0]?.[1]).toMatchObject({ duration: 120, delay: 0 });
  });
});
