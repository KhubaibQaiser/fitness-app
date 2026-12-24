// @vitest-environment jsdom
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

let isReduced = false;
let tellReduced: (event: { matches: boolean }) => void = () => undefined;
window.matchMedia = (query) => {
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
  return media as unknown as MediaQueryList;
};
const setReduced = (value: boolean) =>
  act(() => {
    isReduced = value;
    tellReduced({ matches: value });
  });

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GlassDeckSurface } = await import('@gymos/platform');
const { ToastHost, dismissToasts, toast } =
  await import('../../../packages/ui/src/components/toast-host');

type Run = { target: Element; frames: Keyframe[]; options: KeyframeAnimationOptions };
let runs: Run[] = [];

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLElement.prototype.setPointerCapture = () => undefined;
  Element.prototype.animate = function animate(this: Element, frames, options) {
    runs.push({
      target: this,
      frames: frames as Keyframe[],
      options: options as KeyframeAnimationOptions,
    });
    const run = { finished: Promise.resolve(), cancel: () => undefined };
    return run as unknown as Animation;
  };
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

const mount = (node: ReactNode) => {
  const host = document.createElement('div');
  document.body.append(host);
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
    runs = [];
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

  it('announces a failure at once and the other kinds politely', () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast.error('Not saved');
    });
    expect(card().getAttribute('role')).toBe('alert');
    act(() => {
      dismissToasts();
      toast.warning('Check it');
    });
    expect(cards().map((el) => el.getAttribute('role'))).toContain('status');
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

  it('leaves on Escape', async () => {
    root = mount(<ToastHost surface={GlassDeckSurface} />);
    act(() => {
      toast('Esc');
    });
    act(() => {
      grip().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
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
    const slide = runs.find((run) => run.target === card() && 'transform' in (run.frames[0] ?? {}));
    expect(slide?.frames).toEqual([{ transform: 'translateY(16px)' }, { transform: 'none' }]);
    expect(slide?.options.duration).toBe(492);
    const badge = runs.find((run) => run.frames[0]?.transform === 'scale(0.4)');
    expect(badge?.options).toMatchObject({ duration: 390, delay: 80, fill: 'backwards' });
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
    expect(runs.length).toBeGreaterThan(0);
    for (const { frames, options } of runs) {
      expect(frames.every((frame) => !('transform' in frame))).toBe(true);
      expect(options.duration).toBe(120);
    }
    setReduced(false);
  });
});
