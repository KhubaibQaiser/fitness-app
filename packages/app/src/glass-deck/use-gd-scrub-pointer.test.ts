import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
class FakeHost {
  readonly fake = true;
}
vi.stubGlobal('HTMLElement', FakeHost);

type Ev = Record<string, number>;
type Listener = (e: Ev) => void;
const makeHost = () => {
  const listeners = new Map<string, Listener>();
  return {
    listeners,
    host: Object.assign(new FakeHost(), {
      addEventListener: (name: string, fn: Listener) => listeners.set(name, fn),
      removeEventListener: (name: string) => listeners.delete(name),
      setPointerCapture: vi.fn(),
      getBoundingClientRect: () => ({ top: 100 }),
    }),
  };
};

beforeEach(() => resetRuntime());

const setup = async () => {
  const { useGdScrubPointer } = await import('./use-gd-scrub-pointer');
  const handlers = { begin: vi.fn(), move: vi.fn(), end: vi.fn() };
  let active = true;
  const read = () => {
    const ref = render(() => useGdScrubPointer(handlers, active));
    commit();
    return ref;
  };
  return {
    handlers,
    read,
    setActive: (on: boolean) => {
      active = on;
    },
    attach: (host: unknown) => {
      read()(host as never);
      read(); // the render the new element causes
    },
  };
};

describe('the web scrubber pointer (9.19)', () => {
  it('attaches when the strip appears after the first render, as it does once a long list has loaded', async () => {
    const { handlers, read, attach } = await setup();
    read(); // no strip yet
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 7 });
    expect(handlers.begin).toHaveBeenCalledWith(150);
  });
  it('re-attaches when the strip goes and comes back, and lets go of the old one', async () => {
    const { handlers, attach } = await setup();
    const first = makeHost();
    attach(first.host);
    attach(null);
    expect(first.listeners.size).toBe(0);
    const second = makeHost();
    attach(second.host);
    second.listeners.get('pointerdown')?.({ button: 0, clientY: 150, pointerId: 1 });
    expect(handlers.begin).toHaveBeenCalledWith(50);
  });
  it('a press reports y from the strip top and captures the pointer; moves report dy from the press', async () => {
    const { handlers, attach } = await setup();
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 7 });
    expect(host.setPointerCapture).toHaveBeenCalledWith(7);
    listeners.get('pointermove')?.({ clientY: 290, pointerId: 7 });
    expect(handlers.move).toHaveBeenCalledWith(40);
    listeners.get('pointerup')?.({ pointerId: 7 });
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });
  it('moves with no press, a second button and a cancel with no press are ignored', async () => {
    const { handlers, attach } = await setup();
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointermove')?.({ clientY: 290, pointerId: 1 });
    listeners.get('pointerdown')?.({ button: 2, clientY: 250, pointerId: 1 });
    listeners.get('pointercancel')?.({ pointerId: 1 });
    expect(handlers.move).not.toHaveBeenCalled();
    expect(handlers.begin).not.toHaveBeenCalled();
    expect(handlers.end).not.toHaveBeenCalled();
  });
  it('a cancelled pointer and a lost capture end the drag, once', async () => {
    const { handlers, attach } = await setup();
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 1 });
    listeners.get('pointercancel')?.({ pointerId: 1 });
    listeners.get('lostpointercapture')?.({ pointerId: 1 });
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });
  it('a second pointer neither starts a press nor moves or ends the first', async () => {
    const { handlers, attach } = await setup();
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 1 });
    listeners.get('pointerdown')?.({ button: 0, clientY: 400, pointerId: 2 });
    listeners.get('pointermove')?.({ clientY: 500, pointerId: 2 });
    listeners.get('pointerup')?.({ pointerId: 2 });
    expect(handlers.begin).toHaveBeenCalledTimes(1);
    expect(handlers.move).not.toHaveBeenCalled();
    expect(handlers.end).not.toHaveBeenCalled();
  });
  it('the strip going away mid-drag ends the drag', async () => {
    const { handlers, attach } = await setup();
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 1 });
    attach(null);
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });
  it('an invisible strip takes no press (the prototype: pointer-events none until it shows)', async () => {
    const { handlers, attach, setActive } = await setup();
    setActive(false);
    const { host, listeners } = makeHost();
    attach(host);
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 1 });
    expect(handlers.begin).not.toHaveBeenCalled();
  });
});
