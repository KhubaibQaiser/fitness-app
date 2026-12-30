// @vitest-environment jsdom
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { stubFinishedWebAnimations } from './web-test-animations';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

let isReduced = false;
let tellReduced: (event: { matches: boolean }) => void = () => undefined;
vi.stubGlobal('matchMedia', (query: string) => {
  const isMotion = query.includes('reduced-motion');
  const media = {
    media: query,
    get matches() {
      return isMotion && isReduced;
    },
    addEventListener: (_type: string, listener: typeof tellReduced) => {
      if (isMotion) tellReduced = listener;
    },
    addListener: (listener: typeof tellReduced) => {
      if (isMotion) tellReduced = listener;
    },
    removeEventListener: () => undefined,
    removeListener: () => undefined,
  };
  return media;
});
const setReduced = (value: boolean) =>
  act(() => {
    isReduced = value;
    tellReduced({ matches: value });
  });

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GlassDeckSurface } = await import('@gymos/platform');
const { ToastHost, dismissToast, dismissToasts, stayToast, toast } =
  await import('../../../packages/ui/src/components/toast/toast-host');

const { GdSheet } = await import('../../../packages/app/src/glass-deck/gd-sheet/gd-sheet');

let animate: MockInstance<Element['animate']>;
let restoreAnimations: (() => void) | undefined;

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  HTMLElement.prototype.setPointerCapture = () => undefined;
  restoreAnimations = stubFinishedWebAnimations();
  animate = vi.spyOn(Element.prototype, 'animate');
});

afterAll(() => {
  restoreAnimations?.();
  vi.unstubAllGlobals();
});

const runs = () =>
  animate.mock.calls.map(([frames, options], index) => {
    const target = animate.mock.contexts[index];
    if (!(target instanceof Element) || !Array.isArray(frames) || typeof options !== 'object')
      throw new Error('Expected a toast animation with keyframes and timing options');
    return { target, frames, options };
  });

const cards = () => [...document.querySelectorAll<HTMLElement>('[data-testid="gymos-toast"]')];
const words = () => cards().map((card) => card.textContent);
const card = (): HTMLElement => {
  const first = cards()[0];
  if (first === undefined) throw new Error('no toast');
  return first;
};
const grip = (): HTMLElement => {
  const el = card().querySelector<HTMLElement>('[tabindex="0"]');
  if (el === null) throw new Error('no grip');
  return el;
};
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const pointer = (type: string, clientX = 0, pointerType = 'touch') => {
  const event = new MouseEvent(type, { bubbles: true, clientX, button: 0 });
  Object.assign(event, { pointerId: 1, pointerType });
  grip().dispatchEvent(event);
};

const mount = (
  node: ReactNode,
  host: HTMLElement = document.body.appendChild(document.createElement('div')),
) => {
  const root = createRoot(host);
  act(() => {
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        {node}
      </TamaguiProvider>,
    );
  });
  return root;
};

describe('ToastHost (ADR-0030)', () => {
  let root: Root | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    animate.mockClear();
  });

  afterEach(async () => {
    act(() => {
      dismissToasts();
    });
    await pass(1000);
    act(() => {
      root?.unmount();
    });
    root = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('shows a toast called from outside the tree', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Your session ended. Sign in again.');
    });
    expect(words()).toEqual(['Your session ended. Sign in again.']);
  });

  it('keeps the toast when the screen that triggered it unmounts', () => {
    const Screen = () => {
      const [on, setOn] = useState(true);
      return on ? (
        <button
          type="button"
          onClick={() => {
            toast('Still here');
            setOn(false);
          }}
        >
          go
        </button>
      ) : null;
    };
    root = mount(
      <>
        <ToastHost surface={GlassDeckSurface} />
        <Screen />
      </>,
    );
    act(() => {
      document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.querySelector('button')).toBeNull();
    expect(document.body.textContent).toContain('Still here');
  });

  it('shows the oldest two, and the third when one has left', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('One');
      toast('Two');
      toast('Three');
    });
    expect(words()).toEqual(['Two', 'One']);
    await pass(4300);
    expect(words()).toEqual(['Three']);
    await pass(3000);
    expect(words()).toEqual(['Three']);
    await pass(1300);
    expect(words()).toEqual([]);
  });

  it('keeps one empty polite region, and puts the words of a saved, plain or warning toast in it', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    const region = document.querySelector('[aria-live="polite"]');
    expect(region?.textContent).toBe('');
    act(() => {
      toast.success('Sara Ahmed added');
      toast.warning({ title: 'Sara Ahmed may already be added.', detail: 'Check Clients.' });
      toast('Third');
    });
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(document.querySelector('[aria-live="polite"]')).toBe(region);
    expect([...(region?.children ?? [])].map((el) => el.textContent)).toEqual([
      'Sara Ahmed added',
      'Sara Ahmed may already be added. Check Clients.',
    ]);
    expect(cards().map((el) => el.getAttribute('role'))).toEqual([null, null]);
    await pass(4300);
    expect(region?.textContent).toBe('Third');
  });

  it('says a warning while a sheet makes the page behind it inert', () => {
    root = mount(
      <>
        <main>Page</main>
        <ToastHost surface={GlassDeckSurface} />
        <GdSheet open onClose={() => undefined} title="Edit" closeName="Close">
          <input aria-label="Name" />
        </GdSheet>
      </>,
      document.body,
    );
    act(() => {
      toast.warning('Sara Ahmed may already be added.');
    });
    expect(document.querySelector('main')?.inert).toBe(true);
    const region = document.querySelector<HTMLElement>('[aria-live="polite"]');
    expect(region?.textContent).toBe('Sara Ahmed may already be added.');
    for (let el = region; el !== null; el = el.parentElement) expect(el.inert).not.toBe(true);
  });

  it('says a failure at once by its own role, and not in the polite region too', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast.error('Not saved');
    });
    expect(card().getAttribute('role')).toBe('alert');
    expect(document.querySelector('[aria-live="polite"]')?.textContent).toBe('');
  });

  it.each([
    ['info', 0, ''],
    ['success', 1, ''],
    ['warning', 1, 'var(--gd-over)'],
    ['error', 1, 'var(--gd-flag)'],
  ] as const)('draws %s with %i icon and the ring "%s"', (kind, icons, ring) => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast[kind]('Words');
    });
    expect(card().querySelectorAll('svg')).toHaveLength(icons);
    const glass = card().querySelector<HTMLElement>('.gd-glass');
    expect(glass?.dataset.gdDepth).toBe('near');
    const shadow = glass?.style.boxShadow ?? '';
    if (ring === '') expect(shadow).toBe('');
    else expect(shadow).toContain(`inset 0 0 0 1.5px ${ring}`);
  });

  it('writes a message in two parts as two lines', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast({ title: 'This draft is no longer here', detail: 'It was discarded.' });
    });
    expect(card().textContent).toBe('This draft is no longer hereIt was discarded.');
  });

  it('keeps the time a caller gives a plain toast', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Long', undefined, 8000);
    });
    await pass(7900);
    expect(words()).toEqual(['Long']);
    await pass(300);
    expect(words()).toEqual([]);
  });

  it('waits while the mouse is on it, and goes on with the time that was left', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Held');
    });
    await pass(3000);
    act(() => pointer('pointerenter', 0, 'mouse'));
    expect(grip().style.transform).toBe('scale(1.02)');
    await pass(9000);
    expect(words()).toEqual(['Held']);
    act(() => pointer('pointerleave', 0, 'mouse'));
    expect(grip().style.transform).toBe('');
    await pass(900);
    expect(words()).toEqual(['Held']);
    await pass(300);
    expect(words()).toEqual([]);
  });

  it('stays while the keyboard is in it, also when the mouse leaves', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Focused');
    });
    act(() => grip().focus());
    act(() => pointer('pointerenter', 0, 'mouse'));
    act(() => pointer('pointerleave', 0, 'mouse'));
    await pass(9000);
    expect(words()).toEqual(['Focused']);
  });

  it('leaves on Escape, and keeps the key from what is under it', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Esc');
    });
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => {
      grip().dispatchEvent(escape);
    });
    expect(escape.defaultPrevented).toBe(true);
    await pass(10);
    expect(words()).toEqual([]);
  });

  it('follows a drag, flies off past 72 px and springs back under it', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Drag me');
    });
    act(() => {
      pointer('pointerdown', 100);
      pointer('pointermove', 60);
    });
    expect(grip().style.transform).toBe('translateX(-40px)');
    act(() => pointer('pointerup', 60));
    expect(grip().style.transform).toBe('');
    await pass(10);
    expect(words()).toEqual(['Drag me']);
    act(() => {
      pointer('pointerdown', 100);
      pointer('pointermove', 200);
      pointer('pointerup', 200);
    });
    await pass(10);
    expect(words()).toEqual([]);
  });

  it('runs its button once and leaves', async () => {
    const undo = vi.fn();
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Removed', { label: 'Undo', onPress: undo });
    });
    const button = card().querySelector<HTMLElement>('[role="button"], button');
    expect(button?.textContent).toBe('Undo');
    act(() => {
      button?.click();
      button?.click();
    });
    await pass(10);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(words()).toEqual([]);
  });

  it('arrives from 16 px lower on the layout spring, and grows the badge from 40%', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast.error('Not saved');
    });
    const slide = runs().find(
      (run) => run.target === card() && 'transform' in (run.frames[0] ?? {}),
    );
    expect(slide?.frames).toEqual([{ transform: 'translateY(16px)' }, { transform: 'none' }]);
    expect(slide?.options.duration).toBe(492);
    const badge = runs().find((run) => run.frames[0]?.transform === 'scale(0.4)');
    expect(badge?.options).toMatchObject({ duration: 390, delay: 80, fill: 'backwards' });
  });

  it('never draws a waiting toast that was dismissed with the rest', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('One');
      toast('Two');
      toast.error('Three');
    });
    const seen: (string | null)[][] = [];
    const watch = new MutationObserver(() => seen.push(words()));
    watch.observe(document.body, { childList: true, subtree: true });
    act(() => {
      dismissToasts();
    });
    await pass(1000);
    watch.disconnect();
    expect(seen.flat()).not.toContain('Three');
    expect(words()).toEqual([]);
  });

  it('gives keyboard focus to the other toast, then back to where it came from', async () => {
    root = mount(
      <>
        <input aria-label="Name" />
        <ToastHost surface={GlassDeckSurface} />
      </>,
    );
    act(() => {
      toast('One');
      toast('Two', { label: 'Undo', onPress: () => undefined });
    });
    const name = document.querySelector('input');
    act(() => name?.focus());
    act(() => grip().focus());
    await act(async () => {
      card().querySelector<HTMLElement>('[role="button"], button')?.focus();
      card().querySelector<HTMLElement>('[role="button"], button')?.click();
      await Promise.resolve();
    });
    await pass(10);
    expect(words()).toEqual(['One']);
    expect(document.activeElement).toBe(grip());
    act(() => {
      grip().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await pass(10);
    expect(words()).toEqual([]);
    expect(document.activeElement).toBe(name);
  });

  it.each(['pointerup', 'pointercancel'])(
    'waits while its button is pressed, until %s',
    async (end) => {
      root = mount(<ToastHost surface={GlassDeckSurface} />);
      act(() => {
        toast('Removed', { label: 'Undo', onPress: () => undefined });
      });
      await pass(5900);
      const button = card().querySelector<HTMLElement>('[role="button"], button');
      const press = new MouseEvent('pointerdown', { bubbles: true, button: 0 });
      act(() => {
        button?.dispatchEvent(press);
      });
      await pass(3000);
      expect(words()).toEqual(['RemovedUndo']);
      act(() => {
        document.body.dispatchEvent(new MouseEvent(end, { bubbles: true }));
      });
      await pass(300);
      expect(words()).toEqual([]);
    },
  );

  it('is one live region, not one inside another', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast.error('Not saved');
    });
    const around = card().parentElement?.closest(
      '[aria-live]:not([aria-live="off"]), [role=status]',
    );
    expect(around ?? null).toBeNull();
  });

  it('ends a long second line after three lines', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast({ title: 'Not saved', detail: 'word '.repeat(200) });
    });
    const lines = [...card().querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.children.length === 0 && el.textContent.startsWith('word'))
      .map((el) => el.style.webkitLineClamp || el.style.getPropertyValue('-webkit-line-clamp'));
    expect(lines).toEqual(['3']);
  });

  it('keeps its time while the tab is hidden, and does not lift', async () => {
    const hide = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const turn = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('While you were away');
    });
    await pass(9000);
    expect(words()).toEqual(['While you were away']);
    expect(grip().style.transform).toBe('');
    hide.mockReturnValue('visible');
    turn();
    await pass(3000);
    hide.mockReturnValue('hidden');
    turn();
    await pass(9000);
    expect(words()).toEqual(['While you were away']);
    hide.mockReturnValue('visible');
    turn();
    await pass(1300);
    expect(words()).toEqual([]);
    hide.mockRestore();
  });

  it('only fades under reduced motion', async () => {
    setReduced(true);
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast.error('Not saved');
    });
    act(() => pointer('pointerenter', 0, 'mouse'));
    expect(grip().style.transform).toBe('');
    act(() => {
      dismissToasts();
    });
    await pass(10);
    const reducedRuns = runs();
    expect(reducedRuns.length).toBeGreaterThan(0);
    for (const { frames, options } of reducedRuns) {
      expect(frames.every((frame) => !('transform' in frame))).toBe(true);
      expect(options.duration).toBe(120);
    }
    setReduced(false);
  });
});

describe('the toast that stays (shared 9.61)', () => {
  let root: Root | undefined;
  const onLeave = vi.fn();
  const onPress = vi.fn();
  const stay = (over: Partial<Parameters<typeof stayToast>[0]> = {}) =>
    act(() => {
      stayToast({
        id: 'goal',
        kind: 'error',
        message: "The goal wasn't saved.",
        button: { label: 'Try again', isBusy: false, onPress },
        onLeave,
        ...over,
      });
    });
  const button = (name: string): HTMLElement => {
    const found = [...card().querySelectorAll<HTMLElement>('[role="button"]')].find(
      (el) => (el.getAttribute('aria-label') ?? el.textContent) === name,
    );
    if (found === undefined) throw new Error(`no ${name}`);
    return found;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    onLeave.mockClear();
    onPress.mockClear();
    root = mount(<ToastHost surface={GlassDeckSurface} />);
  });
  afterEach(async () => {
    act(() => {
      dismissToasts();
    });
    await pass(1000);
    act(() => root?.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('is still there after an hour, held and let go or not', async () => {
    stay();
    act(() => pointer('pointerenter', 0, 'mouse'));
    act(() => pointer('pointerleave', 0, 'mouse'));
    await pass(3_600_000);
    expect(words()).toEqual(["The goal wasn't saved.Try again"]);
    expect(card().getAttribute('role')).toBe('alert');
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('keeps standing when its button is pressed, and takes a second press', async () => {
    stay();
    act(() => button('Try again').click());
    act(() => button('Try again').click());
    await pass(1000);
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(cards()).toHaveLength(1);
  });

  it('is updated in place, and takes no press while it tries', () => {
    stay();
    stay({ button: { label: 'Trying…', isBusy: true, onPress } });
    expect(words()).toEqual(["The goal wasn't saved.Trying…"]);
    expect(button('Trying…').getAttribute('aria-disabled')).toBe('true');
    act(() => button('Trying…').click());
    expect(onPress).not.toHaveBeenCalled();
  });

  it('leaves by its close button and says so once', async () => {
    stay();
    act(() => button('Close').click());
    expect(onLeave).toHaveBeenCalledTimes(1);
    await pass(300);
    expect(cards()).toHaveLength(0);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('leaves on Escape and by a swipe', async () => {
    stay();
    act(() => {
      button('Close').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    await pass(300);
    expect(cards()).toHaveLength(0);
    stay();
    act(() => pointer('pointerdown', 0));
    act(() => pointer('pointermove', 200));
    act(() => pointer('pointerup', 200));
    await pass(300);
    expect(cards()).toHaveLength(0);
    expect(onLeave).toHaveBeenCalledTimes(2);
  });

  it('can be taken away by its id, alone', async () => {
    stay();
    stay({ id: 'vitals', kind: 'warning', message: 'The vitals may not be saved.' });
    act(() => {
      dismissToast('goal');
    });
    await pass(300);
    expect(words()).toEqual(['The vitals may not be saved.Try again']);
  });
});
