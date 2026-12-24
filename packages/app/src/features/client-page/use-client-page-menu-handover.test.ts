import { EventEmitter, once } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

beforeEach(resetRuntime);
afterEach(unmount);

const settle = () => new Promise((done) => setTimeout(done, 0));

const setup = async (exits: Promise<unknown>[]) => {
  const { useClientPageMenuHandover } = await import('./use-client-page-menu-handover');
  const next = vi.fn();
  const menu = { current: { getAnimations: () => exits.map((finished) => ({ finished })) } };
  const at = () => {
    const h = render(() => useClientPageMenuHandover(menu as never, next));
    commit();
    return h;
  };
  return { at, next };
};

describe('the menu hands over to the sheet (7.8)', () => {
  it('holds until every exit animation of the menu has ended, then opens the sheet once', async () => {
    const exit = new EventEmitter();
    const { at, next } = await setup([Promise.resolve(), once(exit, 'end')]);
    at().start();
    expect(at().handing).toBe(true);
    await settle();
    expect(next).not.toHaveBeenCalled();
    exit.emit('end');
    await settle();
    expect(next).toHaveBeenCalledTimes(1);
    expect(at().handing).toBe(false);
  });

  it('opens the sheet at once when nothing moves, and when an exit is cancelled', async () => {
    const still = await setup([]);
    still.at().start();
    still.at();
    await settle();
    expect(still.next).toHaveBeenCalledTimes(1);
    unmount();
    resetRuntime();
    const cut = await setup([Promise.reject(new Error('cancelled'))]);
    cut.at().start();
    cut.at();
    await settle();
    expect(cut.next).toHaveBeenCalledTimes(1);
  });

  it('opens nothing when the page has gone', async () => {
    const exit = new EventEmitter();
    const { at, next } = await setup([once(exit, 'end')]);
    at().start();
    at();
    unmount();
    exit.emit('end');
    await settle();
    expect(next).not.toHaveBeenCalled();
  });
});
