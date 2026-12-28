// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicConfig } from '@gymos/contracts';
import type * as UiKit from '@gymos/ui';
import type * as MealsModule from '../../../packages/app/src/features/guides-deck/meals-guide-screen/meals-guide-screen';
import type * as TargetsModule from '../../../packages/app/src/features/guides-deck/targets-guide-screen/targets-guide-screen';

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
type Config = {
  data: { nutrition?: Nutrition } | undefined;
  isPending: boolean;
  isLoadingError: boolean;
  refetch: () => Promise<unknown>;
};
const loaded = (nutrition?: Nutrition): Config => ({
  data: nutrition === undefined ? {} : { nutrition },
  isPending: false,
  isLoadingError: false,
  refetch: () => Promise.resolve(),
});
const api = vi.hoisted((): { config: unknown } => ({ config: undefined }));
vi.mock('../../../packages/app/src/api', () => ({ usePublicConfig: () => api.config }));

let ui: typeof UiKit;
let targets: typeof TargetsModule;
let meals: typeof MealsModule;
const scrolled = vi.fn();
let fontsLoaded: () => void = () => undefined;
const fontsReady = new Promise<void>((resolve) => {
  fontsLoaded = resolve;
});
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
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
  Element.prototype.animate = function animate() {
    return { finished: Promise.resolve(), cancel: () => undefined } as unknown as Animation;
  };
  Element.prototype.scroll = scrolled;
  Object.defineProperty(document, 'fonts', { value: { ready: fontsReady } });
  ui = await import('@gymos/ui');
  targets =
    await import('../../../packages/app/src/features/guides-deck/targets-guide-screen/targets-guide-screen');
  meals =
    await import('../../../packages/app/src/features/guides-deck/meals-guide-screen/meals-guide-screen');
}, 60_000);

let unmount: () => void = () => undefined;
beforeEach(() => {
  api.config = loaded();
  dims.width = 1440;
  window.history.replaceState(null, '', '/tools/targets');
});
afterEach(() => {
  act(() => unmount());
  push.mockClear();
  scrolled.mockClear();
});

const mount = (guide: 'targets' | 'meals' = 'targets') => {
  const Screen = guide === 'targets' ? targets.TargetsGuideScreen : meals.MealsGuideScreen;
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  const root = createRoot(host);
  const draw = () =>
    act(() =>
      root.render(
        <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
          <Screen />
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
      '5Macros & fiber172 g protein',
      'Safety & progress',
    ]);
  });

  it('says the example uses the app’s standard pace, not the workspace’s', () => {
    api.config = loaded({ weeklyDeltaKg: { LOSE: { STANDARD: -0.5 } } });
    mount();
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
  it('are hidden from a screen reader, and marked busy, while they load', () => {
    api.config = { ...loaded(), data: undefined, isPending: true };
    mount();
    expect(document.querySelector('#goal [aria-busy=true]')).not.toBeNull();
    expect(document.querySelectorAll('#goal b[aria-hidden=true]')).toHaveLength(12);
  });

  it('give an alert and never the default paces when they cannot load; Try again loads, then focuses the step', async () => {
    const refetch = vi.fn(() => {
      api.config = loaded({ weeklyDeltaKg: { LOSE: { STANDARD: -0.5 } } });
      return Promise.resolve();
    });
    api.config = { ...loaded(), data: undefined, isLoadingError: true, refetch };
    const draw = mount();
    expect(document.querySelector('#goal [role=alert]')?.textContent).toContain(
      'Can’t load this workspace’s paces',
    );
    expect(section('goal')).not.toContain('−20%');
    await act(async () => {
      button('Try again').click();
      await Promise.resolve();
    });
    draw();
    expect(refetch).toHaveBeenCalledOnce();
    expect(document.activeElement?.id).toBe('h-goal');
    expect(section('goal')).toContain('This workspace sets Lose fat as a weekly change in kg.');
    expect(section('goal')).toContain('−0.5 kg/wk');
  });
});
