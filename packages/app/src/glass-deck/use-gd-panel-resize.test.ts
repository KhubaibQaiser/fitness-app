import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gdPanelCarry, gdPanelResize } from '../../../ui/src/glass-deck/gd-form-logic';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

const rt = vi.hoisted(() => ({ reduced: false }));

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
vi.mock('@gymos/ui', () => ({
  gdPanelCarry,
  gdPanelResize,
  gdSpringCurve: () => ({ durationMs: 492 }),
  gdSpringEasing: () => 'spring',
  useReducedMotion: () => rt.reduced,
}));

type Anim = { cancel: () => void; finished: Promise<void> };
class FakeHTMLElement {
  natural = 100;
  /** The animated height while an animation runs: what `offsetHeight` reads until it is cancelled. */
  animating: number | null = null;
  get offsetHeight() {
    return this.animating ?? this.natural;
  }
  set offsetHeight(value: number) {
    this.natural = value;
  }
  top = 50;
  /** The inline height the hook holds for a moment to ask the layout where the top would be. */
  style = { height: '' };
  /** Where a centring layout puts the top while a height is held; null where the top is anchored. */
  topWhileHeld: number | null = null;
  animations: {
    keyframes: unknown;
    options: unknown;
    anim: Anim;
    settle: () => void;
    fail: (e: unknown) => void;
  }[] = [];
  getBoundingClientRect() {
    return {
      top: this.style.height !== '' && this.topWhileHeld !== null ? this.topWhileHeld : this.top,
    };
  }
  animate(keyframes: unknown, options: unknown) {
    let settle: () => void = () => undefined;
    let fail: (e: unknown) => void = () => undefined;
    const finished = new Promise<void>((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });
    const anim = {
      cancel: vi.fn(() => {
        this.animating = null;
      }),
      finished,
    };
    this.animations.push({ keyframes, options, anim, settle, fail });
    return anim;
  }
}
class FakeObserver {
  static current: FakeObserver | undefined;
  constructor(readonly callback: () => void) {
    FakeObserver.current = this;
  }
  /** As a real observer does: reports the element once it is observed. */
  observe = vi.fn(() => this.callback());
  disconnect = vi.fn();
}
const listeners = new Map<string, { fn: () => void; options: unknown }>();
vi.stubGlobal('HTMLElement', FakeHTMLElement);
vi.stubGlobal('ResizeObserver', FakeObserver);
vi.stubGlobal(
  'DOMException',
  class extends Error {
    constructor(
      message: string,
      readonly name2: string,
    ) {
      super(message);
      this.name = name2;
    }
  },
);
vi.stubGlobal('window', {
  addEventListener: (type: string, fn: () => void, options: unknown) =>
    listeners.set(type, { fn, options }),
  removeEventListener: (type: string) => listeners.delete(type),
});

let panel: FakeHTMLElement;
let inner: FakeHTMLElement;

const frame = async (key: string, ready: boolean) => {
  const { useGdPanelResize } = await import('./use-gd-panel-resize');
  render(() =>
    useGdPanelResize({ current: panel as never }, { current: inner as never }, key, ready),
  );
  commit();
};
const observe = () => FakeObserver.current?.callback();

beforeEach(() => {
  resetRuntime();
  listeners.clear();
  FakeObserver.current = undefined;
  rt.reduced = false;
  panel = new FakeHTMLElement();
  inner = new FakeHTMLElement();
  inner.offsetHeight = 80;
});

describe('the panel resize (doc 9.10)', () => {
  it('animates from the old box to the new: height from offsetHeight, the top edge carried', async () => {
    await frame('signin', true);
    panel.offsetHeight = 160;
    panel.top = 20;
    inner.offsetHeight = 140;
    observe();
    expect(panel.animations).toHaveLength(1);
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '100px', transform: 'translateY(30px)' },
      { height: '160px', transform: 'none' },
    ]);
    expect(panel.animations[0]?.options).toEqual({ duration: 492, easing: 'spring' });
  });

  it('a change of content where the layout centres the panel carries nothing: both edges move evenly (R1)', async () => {
    await frame('signin', true);
    // Desktop: 316 tall at 342, then sign-up, 504 tall, which the grid centres at 248.
    panel.offsetHeight = 316;
    panel.top = 342;
    await frame('signin', true);
    observe();
    panel.animations.length = 0;
    panel.offsetHeight = 504;
    panel.top = 248;
    panel.topWhileHeld = 342;
    inner.offsetHeight = 480;
    await frame('signup', true);
    observe();
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '316px', transform: 'translateY(0px)' },
      { height: '504px', transform: 'none' },
    ]);
    expect(panel.style.height).toBe('');
  });
  it('a change inside one content where the layout centres the panel carries nothing: both edges move out together (O253)', async () => {
    await frame('signin', true);
    // 1440x1000 sign in: 316 tall at 342, an error arrives, 364 tall, which the grid centres at 318.
    panel.offsetHeight = 316;
    panel.top = 342;
    await frame('signin', true);
    observe();
    panel.animations.length = 0;
    panel.offsetHeight = 364;
    panel.top = 318;
    panel.topWhileHeld = 342;
    inner.offsetHeight = 340;
    observe();
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '316px', transform: 'translateY(0px)' },
      { height: '364px', transform: 'none' },
    ]);
  });
  it('a change of content where the top is anchored carries the fit\u2019s move, and so does a change inside it', async () => {
    panel.offsetHeight = 316;
    panel.top = 169;
    await frame('signin', true);
    panel.offsetHeight = 504;
    panel.top = 136;
    inner.offsetHeight = 480;
    await frame('signup', true);
    observe();
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '316px', transform: 'translateY(33px)' },
      { height: '504px', transform: 'none' },
    ]);
    // Then errors arrive and the fit lifts the anchored top by another 12 px: carried, so it glides.
    panel.animations[0]?.settle();
    await Promise.resolve();
    panel.offsetHeight = 528;
    panel.top = 124;
    inner.offsetHeight = 504;
    observe();
    expect(panel.animations[1]?.keyframes).toEqual([
      { height: '504px', transform: 'translateY(12px)' },
      { height: '528px', transform: 'none' },
    ]);
  });

  it('does not animate when nothing changed, or under reduced motion', async () => {
    await frame('signin', true);
    observe();
    expect(panel.animations).toHaveLength(0);
    rt.reduced = true;
    await frame('signin', true);
    panel.offsetHeight = 160;
    observe();
    expect(panel.animations).toHaveLength(0);
  });

  it('while not ready it only re-reads the box; an entrance that moves the panel leaves no wrong first box', async () => {
    await frame('signin', false);
    // The entrance (translateY(46%) scale(.94)) moves the top and settles; heights are the layout's.
    panel.top = 400;
    observe();
    expect(panel.animations).toHaveLength(0);
    panel.top = 50;
    await frame('signin', true);
    // The box was read again as it turned ready: a change now carries from top 50, not 400.
    panel.offsetHeight = 140;
    inner.offsetHeight = 120;
    observe();
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '100px', transform: 'translateY(0px)' },
      { height: '140px', transform: 'none' },
    ]);
  });

  it('takes the in-flight box when an animation was running, and cancels it', async () => {
    await frame('signin', true);
    panel.offsetHeight = 160;
    inner.offsetHeight = 140;
    observe();
    const first = panel.animations[0];
    panel.animating = 130;
    panel.offsetHeight = 110;
    inner.offsetHeight = 90;
    observe();
    expect(first?.anim.cancel).toHaveBeenCalled();
    expect(panel.animations[1]?.keyframes).toEqual([
      { height: '130px', transform: 'translateY(0px)' },
      { height: '110px', transform: 'none' },
    ]);
  });

  it('swallows the abort of a replaced animation and reports any other failure', async () => {
    await frame('signin', true);
    panel.offsetHeight = 160;
    inner.offsetHeight = 140;
    observe();
    const unhandled: unknown[] = [];
    const collect = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', collect);
    const Abort = DOMException as unknown as new (m: string, n: string) => Error;
    panel.animating = 150;
    panel.animations[0]?.fail(new Abort('x', 'AbortError'));
    await new Promise((r) => setTimeout(r, 0));
    expect(unhandled).toEqual([]);
    panel.offsetHeight = 100;
    inner.offsetHeight = 80;
    observe();
    const boom = new Error('boom');
    panel.animations[1]?.fail(boom);
    await new Promise((r) => setTimeout(r, 0));
    process.off('unhandledRejection', collect);
    expect(unhandled).toEqual([boom]);
  });

  it('a scroll refreshes the top only, and passively', async () => {
    await frame('signin', true);
    expect(listeners.get('scroll')?.options).toEqual({ capture: true, passive: true });
    panel.top = 10;
    listeners.get('scroll')?.fn();
    panel.offsetHeight = 140;
    panel.top = 10;
    inner.offsetHeight = 120;
    observe();
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '100px', transform: 'translateY(0px)' },
      { height: '140px', transform: 'none' },
    ]);
  });

  it('a scroll that lands between a content change and the observer does not erase the change', async () => {
    await frame('signin', true);
    // The content has already changed, the observer has not reported it.
    inner.offsetHeight = 120;
    panel.offsetHeight = 140;
    panel.top = 30;
    listeners.get('scroll')?.fn();
    observe();
    expect(panel.animations).toHaveLength(1);
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '100px', transform: 'translateY(20px)' },
      { height: '140px', transform: 'none' },
    ]);
  });

  it('stops observing and listening when the effect goes', async () => {
    await frame('signin', true);
    const observer = FakeObserver.current;
    await frame('forgot', true);
    expect(observer?.disconnect).toHaveBeenCalled();
    expect(FakeObserver.current).not.toBe(observer);
  });

  it('across a change of key: the new content is observed, and it animates from the old box', async () => {
    await frame('signin', true);
    // The new content is taller and the panel moved up as it grew; the observer reports it as soon as it observes.
    panel.offsetHeight = 180;
    panel.top = 30;
    inner = new FakeHTMLElement();
    inner.offsetHeight = 160;
    await frame('forgot', true);
    expect(panel.animations).toHaveLength(1);
    expect(panel.animations[0]?.keyframes).toEqual([
      { height: '100px', transform: 'translateY(20px)' },
      { height: '180px', transform: 'none' },
    ]);
  });
});
