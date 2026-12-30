// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicConfig } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as MealsModule from '../../../packages/app/src/features/guides-deck/meals-guide-screen/meals-guide-screen';
import type * as TargetsModule from '../../../packages/app/src/features/guides-deck/targets-guide-screen/targets-guide-screen';
import { stubFinishedAccountAnimations } from './account-test-fixtures';

const dims = vi.hoisted(() => ({ width: 1440, height: 900, scale: 1, fontScale: 1 }));
vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => dims,
}));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
const push = vi.hoisted(() => vi.fn());
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/tools/targets',
}));
type Nutrition = NonNullable<PublicConfig['nutrition']>;
type Config = { nutrition?: Nutrition };
const configKey = ['guides-config'];
const api = vi.hoisted(() => ({ load: vi.fn<() => Promise<Config>>() }));
vi.mock('../../../packages/app/src/api', () => ({
  publicConfigQueryOptions: () => ({ queryKey: configKey, queryFn: api.load, staleTime: Infinity }),
}));

let ui: typeof UiKit;
let targets: typeof TargetsModule;
let meals: typeof MealsModule;
const scrolled = vi.fn();
let fontsLoaded: () => void = () => undefined;
const fontsReady = new Promise<void>((resolve) => {
  fontsLoaded = resolve;
});
let restoreAnimations: (() => void) | undefined;
afterAll(() => restoreAnimations?.());

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.matchMedia = (media: string) => {
    const mql = {
      media,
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
  vi.stubGlobal('CSS', { escape: (value: string) => value, supports: () => true });
  restoreAnimations = stubFinishedAccountAnimations();
  Element.prototype.scroll = scrolled;
  Object.defineProperty(document, 'fonts', { value: { ready: fontsReady } });
  ui = await import('@gymos/ui');
  targets =
    await import('../../../packages/app/src/features/guides-deck/targets-guide-screen/targets-guide-screen');
  meals =
    await import('../../../packages/app/src/features/guides-deck/meals-guide-screen/meals-guide-screen');
}, 60_000);

let unmount: () => void = () => undefined;
let client: QueryClient;
beforeEach(() => {
  api.load.mockReset().mockResolvedValue({});
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  dims.width = 1440;
  window.history.replaceState(null, '', '/tools/targets');
});
afterEach(() => {
  act(() => unmount());
  client.clear();
  onlineManager.setOnline(true);
  push.mockClear();
  scrolled.mockClear();
});

const mount = (guide: 'targets' | 'meals' = 'targets', data: Config | null = {}) => {
  if (data !== null) client.setQueryData(configKey, data);
  const Screen = guide === 'targets' ? targets.TargetsGuideScreen : meals.MealsGuideScreen;
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const draw = () =>
    act(() =>
      root.render(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <QueryClientProvider client={client}>
            <Screen />
          </QueryClientProvider>
        </ui.TamaguiProvider>,
      ),
    );
  draw();
  unmount = () => root.unmount();
  return draw;
};
const button = (name: string) => {
  const found = [...document.querySelectorAll<HTMLElement>('[role="button"],button')].find((b) =>
    (b.getAttribute('aria-label') ?? b.textContent).includes(name),
  );
  if (found === undefined) throw new Error(`no button "${name}"`);
  return found;
};
const press = (name: string) => act(() => button(name).click());
const section = (id: string) => document.getElementById(id)?.textContent ?? '';
const contents = () =>
  [...document.querySelectorAll('ol button')].map((b) => b.textContent.replace(/\s+/g, ' '));

describe('How targets work', () => {
  it('has the six sections, each a region named by its heading, and a contents row for each', () => {
    mount();
    const regions = [...document.querySelectorAll('article section')];
    expect(regions.map((r) => r.id)).toEqual(['vitals', 'bmr', 'tdee', 'goal', 'macros', 'safety']);
    expect(
      regions.map((r) => document.getElementById(r.getAttribute('aria-labelledby') ?? '')?.tagName),
    ).toEqual(Array(6).fill('H2'));
    expect(contents()).toEqual([
      '1Client vitals78 kg',
      '2BMR (resting burn)1,490 kcal',
      '3TDEE (daily burn)2,049 kcal',
      '4Goal calories1,639 kcal',
      '5Macros & fiber140 g protein',
      'Safety & progress',
    ]);
  });

  it('says the example uses the app’s standard pace, not the workspace’s', () => {
    mount('targets', { nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.5 } } } });
    expect(document.querySelector('.ex')?.textContent).toBe(
      'Light activity, at the app’s standard pace.',
    );
  });

  it('follows the goal chosen through the pane and the steps', () => {
    mount();
    expect(section('goal')).toContain('2,049 × 0.80 = 1,639 kcal a day, about −0.37 kg a week');
    press('Gain');
    expect(button('Gain').getAttribute('aria-pressed')).toBe('true');
    expect(section('goal')).toContain('2,049 × 1.10 = 2,254 kcal a day, about +0.19 kg a week');
    expect(section('macros')).toContain('Gain: 78 kg × 1.8 g = 140 g protein');
    expect(contents()).toContain('4Goal calories2,254 kcal');
  });

  it('goes to a section from its row: heading focused, address and row marked', () => {
    mount();
    press('Macros & fiber');
    expect(document.activeElement?.id).toBe('h-macros');
    expect(window.location.hash).toBe('#macros');
    expect(document.querySelector('ol [aria-current=true]')?.textContent).toContain('Macros');
    expect(scrolled).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'smooth' }));
  });

  it('opens on the section in the address, without a smooth scroll', () => {
    window.history.replaceState(null, '', '/tools/targets#goal');
    mount();
    expect(document.activeElement?.id).toBe('h-goal');
    expect(scrolled).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('lands on it again once the fonts have changed the lines above it', async () => {
    window.history.replaceState(null, '', '/tools/targets#goal');
    mount();
    scrolled.mockClear();
    await act(async () => {
      fontsLoaded();
      await fontsReady;
    });
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it('leaves for Tools and for the other guide', () => {
    mount();
    press('Back to Tools');
    expect(push).toHaveBeenLastCalledWith('/tools', expect.anything());
    press('How meals are planned');
    expect(push).toHaveBeenLastCalledWith('/tools/meals', expect.anything());
  });

  it('puts the article first on desktop and the pane first on a phone', () => {
    const order = () =>
      [...document.querySelectorAll('article,aside')].map((e) => e.tagName.toLowerCase());
    mount();
    expect(order()).toEqual(['article', 'aside']);
    act(() => unmount());
    dims.width = 390;
    mount();
    expect(order()).toEqual(['aside', 'article']);
  });

  it('folds the open contents on Escape, back on the fold button (phone)', () => {
    dims.width = 390;
    mount();
    press('Contents');
    expect(button('Contents').getAttribute('aria-expanded')).toBe('true');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(button('Contents').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button('Contents'));
  });
});

describe('How meals are planned', () => {
  const day = () => document.querySelector('.key')?.textContent.replace(/\s+/g, ' ').trim();

  it('has its six sections, with no numbers', () => {
    mount('meals');
    expect([...document.querySelectorAll('article section')].map((s) => s.id)).toEqual([
      'overview',
      'breakfast',
      'lunch',
      'dinner',
      'snacks',
      'prep',
    ]);
    expect(contents()).toEqual(['Meals per day', 'Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Prep']);
  });

  it('follows the meals a day chosen, in the pane and in Snacks', () => {
    mount('meals');
    expect(button('4 meals').getAttribute('aria-pressed')).toBe('true');
    expect(day()).toBe('Breakfast 25%Lunch 35%Snack 12%Dinner 28%');
    press('3 meals');
    expect(day()).toBe('Breakfast 28%Lunch 47%Dinner 25%');
    expect(section('snacks')).toContain('With 3 meals there is no snack.');
    press('5 meals');
    expect(day()).toBe('Breakfast 24%Snack 8%Lunch 32%Snack 8%Dinner 28%');
    expect(section('snacks')).toContain('5 meals, two snacks');
    expect(section('snacks')).toContain('Two snacks, each built the same way.');
  });

  it('sets the first bar segment share through a CSS custom property', () => {
    mount('meals');
    const segment = document.querySelector<HTMLElement>('.mbar i');
    expect(segment?.style.getPropertyValue('--share')).toBe('25');
    expect(segment?.style.flexGrow).toBe('');
  });

  it('keeps the chooser in sight with the contents folded (phone)', () => {
    dims.width = 390;
    mount('meals');
    expect(button('Contents').getAttribute('aria-expanded')).toBe('false');
    expect(button('4 meals').closest('.fold')).toBeNull();
  });

  it('names the pane beside each guide by what it holds', () => {
    const pane = () => document.querySelector('aside')?.getAttribute('aria-label');
    mount('meals');
    expect(pane()).toBe('Meals a day and contents');
    act(() => unmount());
    mount();
    expect(pane()).toBe('Example and contents');
  });

  it('leaves for the other guide', () => {
    mount('meals');
    press('How targets work');
    expect(push).toHaveBeenLastCalledWith('/tools/targets', expect.anything());
  });
});

describe('the workspace’s paces', () => {
  it('shows Retry while offline without hiding the rest of the guide', async () => {
    onlineManager.setOnline(false);
    mount('targets', null);
    expect(document.querySelector('#goal [role=alert]')?.textContent).toContain('Try again');
    expect(section('macros')).toContain('140 g');
    expect(document.querySelector('#goal [aria-busy=true]')).toBeNull();
    expect(api.load).not.toHaveBeenCalled();
    await act(() => {
      button('Try again').click();
      onlineManager.setOnline(true);
      return Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(document.activeElement?.id).toBe('h-goal');
      expect(document.querySelector('#goal [role=alert]')).toBeNull();
    });
    expect(api.load).toHaveBeenCalledOnce();
  });

  it('keeps cached workspace paces readable while offline', () => {
    onlineManager.setOnline(false);
    mount('targets', { nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.5 } } } });
    expect(section('goal')).toContain('−0.5 kg/wk');
    expect(document.querySelector('#goal [role=alert]')).toBeNull();
    expect(api.load).not.toHaveBeenCalled();
  });

  it('keeps the pace values hidden from screen readers while loading', () => {
    api.load.mockImplementation(() => new Promise(() => undefined));
    mount('targets', null);
    expect(document.querySelector('#goal [aria-busy=true]')).not.toBeNull();
    expect(document.querySelectorAll('#goal b[aria-hidden=true]')).toHaveLength(12);
  });

  it('shows the alert on failure and focuses the heading after a successful retry', async () => {
    api.load.mockRejectedValueOnce(new Error('first request failed')).mockResolvedValue({
      nutrition: { weeklyDeltaKg: { LOSE: { STANDARD: -0.5 } } },
    });
    await act(() => {
      mount('targets', null);
      return Promise.resolve();
    });
    await vi.waitFor(() => {
      expect(document.querySelector('#goal [role=alert]')?.textContent).toContain(
        'Can’t load this workspace’s paces',
      );
    });
    expect(section('goal')).not.toContain('−20%');
    await act(() => {
      button('Try again').click();
      return Promise.resolve();
    });
    expect(api.load).toHaveBeenCalledTimes(2);
    expect(document.activeElement?.id).toBe('h-goal');
    expect(section('goal')).toContain('This workspace sets Lose fat as a weekly change in kg.');
    expect(section('goal')).toContain('−0.5 kg/wk');
  });
});
