import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
class FakeHost {
  readonly fake = true;
}
vi.stubGlobal('HTMLElement', FakeHost);

type Listener = (e: Record<string, number>) => void;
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
  const { host, listeners } = makeHost();
  const read = () => render(() => useGdScrubPointer(handlers));
  read().current = host as never;
  commit();
  return { handlers, host, listeners };
};

describe('the web scrubber pointer (9.19)', () => {
  it('a press reports y from the strip top and captures the pointer; moves report dy from the press', async () => {
    const { handlers, host, listeners } = await setup();
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 7 });
    expect(handlers.begin).toHaveBeenCalledWith(150);
    expect(host.setPointerCapture).toHaveBeenCalledWith(7);
    listeners.get('pointermove')?.({ clientY: 290 });
    expect(handlers.move).toHaveBeenCalledWith(40);
    listeners.get('pointerup')?.({});
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });
  it('moves with no press, a second button and a cancel with no press are ignored', async () => {
    const { handlers, listeners } = await setup();
    listeners.get('pointermove')?.({ clientY: 290 });
    listeners.get('pointerdown')?.({ button: 2, clientY: 250, pointerId: 1 });
    listeners.get('pointercancel')?.({});
    expect(handlers.move).not.toHaveBeenCalled();
    expect(handlers.begin).not.toHaveBeenCalled();
    expect(handlers.end).not.toHaveBeenCalled();
  });
  it('a cancelled pointer ends the drag', async () => {
    const { handlers, listeners } = await setup();
    listeners.get('pointerdown')?.({ button: 0, clientY: 250, pointerId: 1 });
    listeners.get('pointercancel')?.({});
    expect(handlers.end).toHaveBeenCalledTimes(1);
  });
});
